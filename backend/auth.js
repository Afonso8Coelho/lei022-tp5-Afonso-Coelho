const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const COOKIE_NAME = 'bookwise_session';
const TOKEN_TTL_SECONDS = 60 * 60;
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) {
  throw new Error('JWT_SECRET tem de existir e ter pelo menos 32 caracteres.');
}

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}
function assinarToken(user) {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64url(JSON.stringify({ sub: String(user.id), role: user.role, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS }));
  const data = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${signature}`;
}
function verificarToken(token) {
  const parts = typeof token === 'string' ? token.split('.') : [];
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  let h, p;
  try { h = JSON.parse(Buffer.from(header, 'base64url').toString()); p = JSON.parse(Buffer.from(payload, 'base64url').toString()); }
  catch { return null; }
  if (h.alg !== 'HS256' || h.typ !== 'JWT' || !Number.isInteger(p.exp) || p.exp <= Math.floor(Date.now() / 1000)) return null;
  const expected = crypto.createHmac('sha256', secret).update(`${header}.${payload}`).digest();
  let received;
  try { received = Buffer.from(signature, 'base64url'); } catch { return null; }
  if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) return null;
  const id = Number(p.sub);
  if (!Number.isInteger(id) || id <= 0) return null;
  return { id };
}
function lerCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index >= 0 && part.slice(0, index).trim() === name) { try { return decodeURIComponent(part.slice(index + 1).trim()); } catch { return null; } }
  }
  return null;
}
function cookieOptions() {
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${TOKEN_TTL_SECONDS}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
}
function setSessionCookie(res, token) { res.setHeader('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(token)}; ${cookieOptions()}`); }
function clearSessionCookie(res) { res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`); }

async function autenticarOpcional(req, res, next) {
  try {
    const token = lerCookie(req, COOKIE_NAME);
    if (!token) return next();
    const identity = verificarToken(token);
    if (!identity) return next();
    const user = await prisma.user.findUnique({ where: { id: identity.id }, select: { id: true, email: true, role: true } });
    if (user) req.user = user;
    next();
  } catch (error) { next(error); }
}
function exigirAutenticacao(req, res, next) {
  if (!req.user) return res.status(401).json({ status: 401, title: 'Não autenticado', detail: 'Inicia sessão para continuar.' });
  next();
}
function exigirPapel(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ status: 401, title: 'Não autenticado', detail: 'Inicia sessão para continuar.' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ status: 403, title: 'Acesso recusado', detail: 'Não tens permissões para executar esta operação.' });
    next();
  };
}
module.exports = { prismaAuth: prisma, bcrypt, assinarToken, verificarToken, lerCookie, setSessionCookie, clearSessionCookie, autenticarOpcional, exigirAutenticacao, exigirPapel };
