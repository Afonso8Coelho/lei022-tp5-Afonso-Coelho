const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

process.env.JWT_SECRET = 'test-secret-for-unit-tests-at-least-32-characters';
const { assinarToken, verificarToken } = require('../backend/auth');

test('JWT válido é aceite e contém apenas a identidade mínima', () => {
  const token = assinarToken({ id: 27, role: 'USER' });
  const user = verificarToken(token);
  assert.deepEqual(user, { id: 27 });
});

test('JWT adulterado é rejeitado', () => {
  const token = assinarToken({ id: 27, role: 'USER' });
  const parts = token.split('.');
  parts[1] = Buffer.from(JSON.stringify({ sub: '999', role: 'ADMIN', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
  assert.equal(verificarToken(parts.join('.')), null);
});

test('JWT expirado é rejeitado', () => {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: '27', role: 'USER', exp: Math.floor(Date.now() / 1000) - 1 })).toString('base64url');
  const data = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', process.env.JWT_SECRET).update(data).digest('base64url');
  assert.equal(verificarToken(`${data}.${signature}`), null);
});
