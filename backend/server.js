require('dotenv').config();
const express = require('express');
const cors = require('cors');
const criarHandlerGraphQL = require('./graphql');
const {
  prismaAuth: prisma, bcrypt, assinarToken, setSessionCookie, clearSessionCookie,
  autenticarOpcional, exigirAutenticacao, exigirPapel
} = require('./auth');

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL tem de estar definida.');
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET tem de existir e ter pelo menos 32 caracteres.');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const allowedOrigins = FRONTEND_ORIGIN.split(',').map(value => value.trim()).filter(Boolean);

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
app.use(cors({ origin(origin, callback) {
  if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error('Origem não autorizada pelo CORS.'));
}, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type'] }));
app.use(express.json({ limit: '20kb', strict: true }));
app.use(autenticarOpcional);

function sendError(res, status, title, detail) { return res.status(status).type('application/problem+json').json({ status, title, detail }); }
class HttpError extends Error { constructor(status, title, detail) { super(detail); this.status = status; this.title = title; this.detail = detail; } }
const ah = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const ESTADOS_LIVRO = ['disponivel', 'emprestado', 'avariado'];
const ESTADOS_CLIENTE = ['ativo', 'inativo'];
const emailValido = value => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
function parseId(value) { const id = Number(value); if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Pedido inválido', 'id inválido'); return id; }
function textoObrigatorio(value, field, max = 200) { if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new HttpError(400, 'Pedido inválido', `${field} inválido`); return value.trim(); }
function validarCampos(body, allowed) { if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Pedido inválido', 'O corpo do pedido tem de ser um objeto JSON.'); const extra = Object.keys(body).filter(key => !allowed.includes(key)); if (extra.length) throw new HttpError(400, 'Pedido inválido', `Campos não permitidos: ${extra.join(', ')}`); }
function paginacao(query) { const page = query.page === undefined ? 1 : Number(query.page); const limit = query.limit === undefined ? 20 : Number(query.limit); if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1) throw new HttpError(400, 'Pedido inválido', 'Parâmetros de paginação inválidos.'); return { page, limit: Math.min(limit, 50) }; }
function resultadoPagina(page, limit, total, items) { return { page, limit, total, items }; }
function validarOrigem(req, res, next) { const origin = req.get('Origin'); if (origin && !allowedOrigins.includes(origin)) return sendError(res, 403, 'Origem recusada', 'A origem do pedido não está autorizada.'); next(); }
// Limite simples em memória para proteger endpoints críticos (por IP).
function rateLimit({ windowMs = 15 * 60 * 1000, max = 10 } = {}) { const hits = new Map(); return (req, res, next) => { const now = Date.now(); const key = req.ip; const current = hits.get(key); if (!current || current.until <= now) hits.set(key, { count: 1, until: now + windowMs }); else current.count++; const record = hits.get(key); if (record.count > max) return sendError(res, 429, 'Demasiados pedidos', 'Tenta novamente mais tarde.'); next(); }; }
const authLimiter = rateLimit({ max: 8 });

// Autenticação: JWT assinado HS256 num cookie HttpOnly/SameSite=Lax.
app.post('/api/auth/register', authLimiter, validarOrigem, ah(async (req, res) => {
  validarCampos(req.body, ['email', 'password']);
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body.password;
  if (!emailValido(email) || typeof password !== 'string' || password.length < 10 || password.length > 128) throw new HttpError(400, 'Pedido inválido', 'Indica um email válido e uma palavra-passe entre 10 e 128 caracteres.');
  const passwordHash = await bcrypt.hash(password, 12);
  let user;
  try { user = await prisma.user.create({ data: { email, passwordHash, role: 'USER' }, select: { id: true, email: true, role: true } }); }
  catch (error) { if (error.code === 'P2002') throw new HttpError(409, 'Conflito', 'Não foi possível criar a conta com esses dados.'); throw error; }
  setSessionCookie(res, assinarToken(user));
  res.status(201).json({ user });
}));
app.post('/api/auth/login', authLimiter, validarOrigem, ah(async (req, res) => {
  validarCampos(req.body, ['email', 'password']);
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body.password;
  const user = emailValido(email) && typeof password === 'string' ? await prisma.user.findUnique({ where: { email } }) : null;
  const valido = user && typeof password === 'string'
    ? await bcrypt.compare(password, user.passwordHash)
    : (typeof password === 'string' ? (await bcrypt.hash(password, 12), false) : false);
  if (!valido) throw new HttpError(401, 'Não autenticado', 'Credenciais inválidas.');
  const safeUser = { id: user.id, email: user.email, role: user.role };
  setSessionCookie(res, assinarToken(safeUser));
  res.status(200).json({ user: safeUser });
}));
app.post('/api/auth/logout', validarOrigem, (req, res) => { clearSessionCookie(res); res.status(204).send(); });
app.get('/api/auth/me', (req, res) => res.status(200).json({ user: req.user || null }));

// Recursos públicos: apenas campos projetados e paginação com máximo de 50 registos.
app.get('/api/items', ah(async (req, res) => { const { page, limit } = paginacao(req.query); const where = {}; if (req.query.name !== undefined) { if (typeof req.query.name !== 'string') throw new HttpError(400, 'Pedido inválido', 'Parâmetro name inválido.'); where.name = { contains: req.query.name.trim(), mode: 'insensitive' }; } let orderBy = { id: 'asc' }; if (req.query.sort !== undefined) { if (!['id', 'name'].includes(req.query.sort)) throw new HttpError(400, 'Pedido inválido', 'Parâmetro sort inválido.'); orderBy = { [req.query.sort]: typeof req.query.order === 'string' && req.query.order.toLowerCase() === 'desc' ? 'desc' : 'asc' }; } const [total, items] = await Promise.all([prisma.item.count({ where }), prisma.item.findMany({ where, select: { id: true, name: true }, orderBy, skip: (page - 1) * limit, take: limit })]); res.json(resultadoPagina(page, limit, total, items)); }));
app.get('/api/items/:id', ah(async (req, res) => { const item = await prisma.item.findUnique({ where: { id: parseId(req.params.id) }, select: { id: true, name: true } }); if (!item) throw new HttpError(404, 'Não encontrado', 'Item não encontrado.'); res.json(item); }));
app.post('/api/items', exigirPapel('ADMIN'), validarOrigem, ah(async (req, res) => { validarCampos(req.body, ['name']); const item = await prisma.item.create({ data: { name: textoObrigatorio(req.body.name, 'name', 100) }, select: { id: true, name: true } }); res.status(201).json(item); }));
app.put('/api/items/:id', exigirPapel('ADMIN'), validarOrigem, ah(async (req, res) => { validarCampos(req.body, ['name']); const item = await prisma.item.update({ where: { id: parseId(req.params.id) }, data: { name: textoObrigatorio(req.body.name, 'name', 100) }, select: { id: true, name: true } }); res.json(item); }));
app.delete('/api/items/:id', exigirPapel('ADMIN'), validarOrigem, ah(async (req, res) => { await prisma.item.delete({ where: { id: parseId(req.params.id) } }); res.status(204).send(); }));
app.get('/api/livros', ah(async (req, res) => { const { page, limit } = paginacao(req.query); const [total, items] = await Promise.all([prisma.livro.count(), prisma.livro.findMany({ select: { id: true, titulo: true, autor: true, estado: true }, orderBy: { id: 'asc' }, skip: (page - 1) * limit, take: limit })]); res.json(resultadoPagina(page, limit, total, items)); }));
app.get('/api/livros/:id', ah(async (req, res) => { const id = parseId(req.params.id); const livro = await prisma.livro.findUnique({ where: { id }, select: { id: true, titulo: true, autor: true, estado: true } }); if (!livro) throw new HttpError(404, 'Não encontrado', 'Livro não encontrado.'); res.json(livro); }));
app.get('/api/livros/:id/emprestimos', exigirAutenticacao, ah(async (req, res) => { const id = parseId(req.params.id); const livro = await prisma.livro.findUnique({ where: { id }, select: { id: true } }); if (!livro) throw new HttpError(404, 'Não encontrado', 'Livro não encontrado.'); const where = req.user.role === 'ADMIN' ? { livroId: id } : { livroId: id, cliente: { ownerId: req.user.id } }; const items = await prisma.emprestimo.findMany({ where, include: { cliente: { select: { id: true, nome: true } } }, orderBy: { id: 'asc' }, take: 50 }); res.json(items); }));
app.post('/api/livros', exigirPapel('ADMIN'), validarOrigem, ah(async (req, res) => { validarCampos(req.body, ['titulo', 'autor', 'estado']); const estado = req.body.estado; if (!ESTADOS_LIVRO.includes(estado)) throw new HttpError(400, 'Pedido inválido', 'Estado inválido.'); const novo = await prisma.livro.create({ data: { titulo: textoObrigatorio(req.body.titulo, 'titulo', 200), autor: textoObrigatorio(req.body.autor, 'autor', 150), estado }, select: { id: true, titulo: true, autor: true, estado: true } }); res.status(201).location(`/api/livros/${novo.id}`).json(novo); }));
app.put('/api/livros/:id', exigirPapel('ADMIN'), validarOrigem, ah(async (req, res) => { const id = parseId(req.params.id); validarCampos(req.body, ['titulo', 'autor', 'estado']); if (!ESTADOS_LIVRO.includes(req.body.estado)) throw new HttpError(400, 'Pedido inválido', 'Estado inválido.'); const livro = await prisma.livro.update({ where: { id }, data: { titulo: textoObrigatorio(req.body.titulo, 'titulo', 200), autor: textoObrigatorio(req.body.autor, 'autor', 150), estado: req.body.estado }, select: { id: true, titulo: true, autor: true, estado: true } }); res.json(livro); }));
app.delete('/api/livros/:id', exigirPapel('ADMIN'), validarOrigem, ah(async (req, res) => { await prisma.livro.delete({ where: { id: parseId(req.params.id) } }); res.status(204).send(); }));

// Clientes: o ownerId é sempre atribuído pelo servidor; USER só vê/edita os seus.
app.get('/api/clientes', exigirAutenticacao, ah(async (req, res) => { const { page, limit } = paginacao(req.query); const where = req.user.role === 'ADMIN' ? {} : { ownerId: req.user.id }; const [total, items] = await Promise.all([prisma.cliente.count({ where }), prisma.cliente.findMany({ where, select: { id: true, nome: true, email: true, estado: true }, orderBy: { id: 'asc' }, skip: (page - 1) * limit, take: limit })]); res.json(resultadoPagina(page, limit, total, items)); }));
app.get('/api/clientes/:id', exigirAutenticacao, ah(async (req, res) => { const id = parseId(req.params.id); const where = req.user.role === 'ADMIN' ? { id } : { id, ownerId: req.user.id }; const cliente = await prisma.cliente.findFirst({ where, select: { id: true, nome: true, email: true, estado: true } }); if (!cliente) throw new HttpError(404, 'Não encontrado', 'Cliente não encontrado.'); res.json(cliente); }));
app.post('/api/clientes', exigirAutenticacao, validarOrigem, ah(async (req, res) => { validarCampos(req.body, ['nome', 'email', 'estado']); const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''; if (!emailValido(email) || !ESTADOS_CLIENTE.includes(req.body.estado ?? 'ativo')) throw new HttpError(400, 'Pedido inválido', 'Dados do cliente inválidos.'); const novo = await prisma.cliente.create({ data: { nome: textoObrigatorio(req.body.nome, 'nome', 100), email, estado: req.body.estado ?? 'ativo', ownerId: req.user.id }, select: { id: true, nome: true, email: true, estado: true } }); res.status(201).location(`/api/clientes/${novo.id}`).json(novo); }));
app.put('/api/clientes/:id', exigirAutenticacao, validarOrigem, ah(async (req, res) => { const id = parseId(req.params.id); validarCampos(req.body, ['nome', 'email', 'estado']); const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''; if (!emailValido(email) || !ESTADOS_CLIENTE.includes(req.body.estado)) throw new HttpError(400, 'Pedido inválido', 'Dados do cliente inválidos.'); const where = req.user.role === 'ADMIN' ? { id } : { id, ownerId: req.user.id }; const result = await prisma.cliente.updateMany({ where, data: { nome: textoObrigatorio(req.body.nome, 'nome', 100), email, estado: req.body.estado } }); if (!result.count) throw new HttpError(404, 'Não encontrado', 'Cliente não encontrado.'); const cliente = await prisma.cliente.findUnique({ where: { id }, select: { id: true, nome: true, email: true, estado: true } }); res.json(cliente); }));
app.delete('/api/clientes/:id', exigirAutenticacao, validarOrigem, ah(async (req, res) => { const id = parseId(req.params.id); const where = req.user.role === 'ADMIN' ? { id } : { id, ownerId: req.user.id }; const result = await prisma.cliente.deleteMany({ where }); if (!result.count) throw new HttpError(404, 'Não encontrado', 'Cliente não encontrado.'); res.status(204).send(); }));
app.get('/api/clientes/:id/emprestimos', exigirAutenticacao, ah(async (req, res) => { const id = parseId(req.params.id); const where = req.user.role === 'ADMIN' ? { id } : { id, ownerId: req.user.id }; const cliente = await prisma.cliente.findFirst({ where }); if (!cliente) throw new HttpError(404, 'Não encontrado', 'Cliente não encontrado.'); const emprestimos = await prisma.emprestimo.findMany({ where: { clienteId: id }, include: { livro: { select: { id: true, titulo: true, autor: true, estado: true } } }, orderBy: { id: 'asc' } }); res.json(emprestimos); }));

// Empréstimos: ADMIN vê todos; USER apenas os associados aos seus clientes.
app.get('/api/emprestimos', exigirAutenticacao, ah(async (req, res) => { const { page, limit } = paginacao(req.query); const where = req.user.role === 'ADMIN' ? {} : { cliente: { ownerId: req.user.id } }; const [total, items] = await Promise.all([prisma.emprestimo.count({ where }), prisma.emprestimo.findMany({ where, include: { cliente: { select: { id: true, nome: true, email: true } }, livro: { select: { id: true, titulo: true, autor: true, estado: true } } }, orderBy: { id: 'asc' }, skip: (page - 1) * limit, take: limit })]); res.json(resultadoPagina(page, limit, total, items)); }));
app.get('/api/emprestimos/:id', exigirAutenticacao, ah(async (req, res) => { const id = parseId(req.params.id); const where = req.user.role === 'ADMIN' ? { id } : { id, cliente: { ownerId: req.user.id } }; const emp = await prisma.emprestimo.findFirst({ where, include: { cliente: { select: { id: true, nome: true } }, livro: { select: { id: true, titulo: true, autor: true, estado: true } } } }); if (!emp) throw new HttpError(404, 'Não encontrado', 'Empréstimo não encontrado.'); res.json(emp); }));
app.post('/api/emprestimos', exigirAutenticacao, validarOrigem, ah(async (req, res) => { validarCampos(req.body, ['clienteId', 'livroId']); const clienteId = req.body.clienteId, livroId = req.body.livroId; if (!Number.isInteger(clienteId) || clienteId <= 0 || !Number.isInteger(livroId) || livroId <= 0) throw new HttpError(400, 'Pedido inválido', 'clienteId e livroId têm de ser inteiros positivos.'); const clienteWhere = req.user.role === 'ADMIN' ? { id: clienteId } : { id: clienteId, ownerId: req.user.id }; const emprestimo = await prisma.$transaction(async tx => { const cliente = await tx.cliente.findFirst({ where: clienteWhere }); if (!cliente) throw new HttpError(404, 'Não encontrado', 'Cliente não encontrado.'); if (cliente.estado !== 'ativo') throw new HttpError(409, 'Conflito', 'O cliente não está ativo.'); const atualizado = await tx.livro.updateMany({ where: { id: livroId, estado: 'disponivel' }, data: { estado: 'emprestado' } }); if (!atualizado.count) throw new HttpError(409, 'Conflito', 'Livro inexistente ou indisponível.'); return tx.emprestimo.create({ data: { clienteId, livroId }, include: { cliente: { select: { id: true, nome: true } }, livro: { select: { id: true, titulo: true, autor: true, estado: true } } } }); }); res.status(201).location(`/api/emprestimos/${emprestimo.id}`).json(emprestimo); }));
app.post('/api/emprestimos/:id/devolver', exigirAutenticacao, validarOrigem, ah(async (req, res) => { const id = parseId(req.params.id); const where = req.user.role === 'ADMIN' ? { id } : { id, cliente: { ownerId: req.user.id } }; const emprestimo = await prisma.$transaction(async tx => { const atual = await tx.emprestimo.findFirst({ where }); if (!atual) throw new HttpError(404, 'Não encontrado', 'Empréstimo não encontrado.'); if (atual.devolvidoEm) throw new HttpError(409, 'Conflito', 'Este empréstimo já foi devolvido.'); await tx.livro.update({ where: { id: atual.livroId }, data: { estado: 'disponivel' } }); return tx.emprestimo.update({ where: { id }, data: { devolvidoEm: new Date() }, include: { cliente: { select: { id: true, nome: true } }, livro: { select: { id: true, titulo: true, autor: true, estado: true } } } }); }); res.json(emprestimo); }));

// GraphQL mantém consultas públicas, mas as mutações exigem ADMIN.
app.all('/graphql', validarOrigem, criarHandlerGraphQL({ prisma }));
app.use((req, res) => sendError(res, 404, 'Não encontrado', 'Rota não existe.'));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return sendError(res, 400, 'Pedido inválido', 'JSON malformado.');
  if (err.type === 'entity.too.large') return sendError(res, 413, 'Pedido demasiado grande', 'O corpo do pedido excede o limite permitido.');
  if (err instanceof HttpError) return sendError(res, err.status, err.title, err.detail);
  if (err.message === 'Origem não autorizada pelo CORS.') return sendError(res, 403, 'Origem recusada', 'A origem do pedido não está autorizada.');
  if (err.code === 'P2002') return sendError(res, 409, 'Conflito', 'Já existe um registo com esse valor único.');
  if (err.code === 'P2025') return sendError(res, 404, 'Não encontrado', 'Registo não encontrado.');
  if (err.code === 'P2003') return sendError(res, 409, 'Conflito', 'O registo está associado a outros dados e não pode ser eliminado.');
  if (err.code === 'P2000') return sendError(res, 400, 'Pedido inválido', 'Valor demasiado longo para o campo.');
  console.error('Erro interno:', err.code || 'UNKNOWN');
  return sendError(res, 500, 'Erro interno', 'Ocorreu um erro inesperado.');
});

const server = app.listen(PORT, () => console.log(`API a executar em http://localhost:${PORT}`));
async function encerrar() { await prisma.$disconnect(); server.close(() => process.exit(0)); }
process.on('SIGINT', encerrar); process.on('SIGTERM', encerrar);
