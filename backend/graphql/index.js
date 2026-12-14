const fs = require('fs');
const path = require('path');
const { buildSchema, GraphQLError } = require('graphql');
const { createHandler } = require('graphql-http/lib/use/express');
const schema = buildSchema(fs.readFileSync(path.join(__dirname, 'schema.graphql'), 'utf8'));
function erro(message, code) { return new GraphQLError(message, { extensions: { code } }); }
function exigirAdmin(context) {
  if (!context?.user) throw erro('Autenticação necessária.', 'UNAUTHENTICATED');
  if (context.user.role !== 'ADMIN') throw erro('Permissão insuficiente.', 'FORBIDDEN');
}
function validarId(id) { if (!Number.isInteger(id) || id <= 0) throw erro('id inválido', 'BAD_USER_INPUT'); }
function validarTexto(valor, campo) { if (typeof valor !== 'string' || !valor.trim()) throw erro(`${campo} não pode ser vazio`, 'BAD_USER_INPUT'); }
function paraGraphQL(livro) { return { ...livro, criadoEm: livro.criadoEm.toISOString() }; }
function traduzirErro(e) {
  if (e instanceof GraphQLError) return e;
  if (e.code === 'P2002') return erro('Já existe um registo com esse valor único.', 'CONFLICT');
  if (e.code === 'P2025') return erro('Registo não encontrado.', 'NOT_FOUND');
  if (e.code === 'P2000') return erro('Valor demasiado longo para o campo.', 'BAD_USER_INPUT');
  console.error('GraphQL:', e.code || 'UNKNOWN');
  return erro('Erro interno.', 'INTERNAL_SERVER_ERROR');
}
module.exports = function criarHandlerGraphQL({ prisma }) {
  const rootValue = {
    livros: async ({ estado, page = 1, limit = 20 }) => { if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1) throw erro('Paginação inválida.', 'BAD_USER_INPUT'); const take = Math.min(limit, 50); try { const lista = await prisma.livro.findMany({ where: estado ? { estado } : undefined, select: { id: true, titulo: true, autor: true, estado: true, criadoEm: true }, orderBy: { id: 'asc' }, skip: (page - 1) * take, take }); return lista.map(paraGraphQL); } catch (e) { throw traduzirErro(e); } },
    livro: async ({ id }) => { validarId(id); try { const livro = await prisma.livro.findUnique({ where: { id }, select: { id: true, titulo: true, autor: true, estado: true, criadoEm: true } }); return livro ? paraGraphQL(livro) : null; } catch (e) { throw traduzirErro(e); } },
    createLivro: async ({ titulo, autor, estado }, context) => { exigirAdmin(context); validarTexto(titulo, 'titulo'); validarTexto(autor, 'autor'); try { const novo = await prisma.livro.create({ data: { titulo: titulo.trim(), autor: autor.trim(), estado } }); return paraGraphQL(novo); } catch (e) { throw traduzirErro(e); } },
    updateLivro: async ({ id, titulo, autor, estado }, context) => { exigirAdmin(context); validarId(id); validarTexto(titulo, 'titulo'); validarTexto(autor, 'autor'); try { const livro = await prisma.livro.update({ where: { id }, data: { titulo: titulo.trim(), autor: autor.trim(), estado } }); return paraGraphQL(livro); } catch (e) { throw traduzirErro(e); } }
  };
  return createHandler({ schema, rootValue, context: req => ({ user: req.user || null }) });
};
