# TP5 — Segurança Aplicacional

**LEI022 — Laboratório de Desenvolvimento de Software · 2026/27**
**Autor:** Afonso Coelho

## 1. Descrição

Continuação da aplicação BookWise desenvolvida nos TP1–TP4. A aplicação permite gerir livros, clientes e empréstimos através de uma API Node.js/Express, Prisma, PostgreSQL e uma interface React.

O TP5 acrescenta autenticação, autorização por papéis (RBAC), controlo de propriedade dos clientes e respetivos empréstimos, validação defensiva, proteção das APIs e integração do fluxo de sessão no frontend.

## 2. Tecnologias

- Backend: Node.js, Express 5, Prisma 6, PostgreSQL, GraphQL.
- Autenticação: JWT HS256 num cookie `HttpOnly`, `SameSite=Lax`, com validade de 1 hora.
- Passwords: bcryptjs com fator de custo 12.
- Frontend: React 19, Vite e Fetch API.
- Testes: Postman e testes manuais de segurança em ambiente local.

## 3. Instalação

Requisitos: Node.js LTS, npm e PostgreSQL.

### Backend

```bash
cd backend
npm install
```

Criar `backend/.env` a partir de `.env.example` e preencher os valores locais:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/DBNAME?schema=public"
PORT=3000
JWT_SECRET="uma-chave-aleatoria-com-pelo-menos-32-caracteres"
FRONTEND_ORIGIN="http://localhost:5173"
NODE_ENV=development
ADMIN_EMAIL="admin@example.com"
ADMIN_PASSWORD="uma-password-forte-com-pelo-menos-12-caracteres"
```

`DATABASE_URL` e `JWT_SECRET` são obrigatórios. A aplicação termina o arranque com erro se estiverem ausentes ou se `JWT_SECRET` tiver menos de 32 caracteres.

Aplicar as migrações e gerar o Prisma Client:

```bash
npx prisma migrate deploy
npx prisma generate
```

Criar a conta administrativa (a palavra-passe é lida do ambiente e guardada apenas como hash):

```bash
npm run create-admin
```

Iniciar a API:

```bash
npm start
```

API: `http://localhost:3000`.

### Frontend

Noutro terminal:

```bash
cd frontend
npm install
```

Criar `frontend/.env` com:

```env
VITE_API_URL=http://localhost:3000/api
```

Iniciar:

```bash
npm run dev
```

Frontend: `http://localhost:5173`.

## 4. Contas e papéis

- `USER`: conta criada pelo formulário de registo. Pode consultar livros, gerir apenas os clientes que criou e consultar/criar/devolver empréstimos associados aos seus clientes.
- `ADMIN`: conta criada através de `npm run create-admin`. Pode gerir livros, consultar e gerir todos os clientes e empréstimos, e executar operações administrativas.

O papel é atribuído no servidor. O registo público cria sempre `USER`; o cliente não pode escolher `role`, `ownerId` ou `isAdmin`.

## 5. Tabela de permissões

| Operação | Público | USER | ADMIN |
|---|---:|---:|---:|
| Registo / login | Sim | Sim | Sim |
| Consultar livros | Sim | Sim | Sim |
| Criar/editar/eliminar livros | Não | Não | Sim |
| Consultar clientes | Não | Apenas próprios | Todos |
| Criar cliente | Não | Sim, fica associado à conta | Sim, fica associado à conta |
| Editar/eliminar cliente | Não | Apenas próprios | Todos |
| Consultar empréstimos | Não | Apenas próprios | Todos |
| Criar/devolver empréstimo | Não | Apenas para clientes próprios | Sim |
| Mutação GraphQL de livros | Não | Não | Sim |

As verificações são executadas no backend. Esconder botões no React é apenas uma adaptação da interface e não é considerado controlo de segurança.

## 6. Autenticação e sessão

Foi escolhido JWT stateless, assinado com HS256. O token contém apenas `sub`, `role` e `exp`; a identidade e o papel efetivos são confirmados no servidor através do utilizador guardado na base de dados.

O JWT é enviado num cookie `HttpOnly` e `SameSite=Lax`, não sendo acessível ao JavaScript do frontend. Em produção, com `NODE_ENV=production`, o cookie também recebe `Secure` e a aplicação deve ser servida por HTTPS. O frontend usa `credentials: 'include'` nos pedidos.

Fluxo:

1. O utilizador envia email e palavra-passe para `POST /api/auth/login`.
2. O servidor normaliza o email e compara a palavra-passe com o hash bcrypt.
3. Se as credenciais forem válidas, emite o JWT e envia-o no cookie HttpOnly.
4. Nos pedidos seguintes, o middleware valida assinatura, algoritmo e expiração e carrega o utilizador da base de dados.
5. O logout limpa o cookie no navegador. A credencial expira também ao fim de uma hora.

Como proteção adicional para pedidos que alteram estado, o backend valida o cabeçalho `Origin` quando este existe e só aceita origens configuradas em `FRONTEND_ORIGIN`. A política `SameSite=Lax` complementa esta validação contra CSRF.

## 7. Proteções implementadas

- Middleware de autenticação: pedidos protegidos sem sessão válida recebem `401`.
- RBAC: operações reservadas a administradores devolvem `403` a utilizadores comuns.
- Ownership: consultas e alterações de clientes e empréstimos de `USER` filtram pela identidade autenticada (`ownerId = req.user.id`).
- Mass Assignment: cada operação de escrita aceita uma allowlist explícita de campos e rejeita propriedades adicionais com `400`.
- Validação sintática e semântica: validação de email, palavra-passe, tipos, estados, identificadores, limites de texto e relações de negócio.
- APIs públicas: projeção explícita de campos e paginação com limite máximo de 50 registos.
- Limites: JSON limitado a 20 KB e rate limiting nos endpoints de registo/login.
- CORS: origens permitidas definidas em `FRONTEND_ORIGIN`, com credenciais.
- Segredos: `.env` está excluído do Git; `.env.example` contém apenas valores fictícios.
- Erros: respostas públicas controladas, sem stack traces nem detalhes SQL. Passwords e tokens não são registados.
- Cabeçalhos: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` e `Permissions-Policy`.
- Prisma ORM: consultas parametrizadas; não é construída SQL dinâmica a partir de entradas do utilizador.

## 8. Vulnerabilidades analisadas

### 8.1 Broken Access Control / IDOR

- **Causa raiz:** identificar um recurso apenas pelo ID recebido no URL, sem confirmar se pertence ao utilizador autenticado.
- **Componente afetado:** endpoints REST de clientes e empréstimos.
- **Correção:** para `USER`, as consultas de detalhe, atualização, eliminação e empréstimos usam simultaneamente o ID e a propriedade (`ownerId: req.user.id`, incluindo a relação `cliente.ownerId`). O ID enviado pelo cliente nunca determina a propriedade.
- **Teste local:** criar duas contas USER (A e B); criar um cliente com A; autenticar B e tentar `GET`, `PUT` e `DELETE /api/clientes/{id-de-A}`. Resultado esperado: `404`, sem leitura ou alteração. Repetir com A: a operação sobre o seu próprio cliente deve funcionar.

### 8.2 Mass Assignment

- **Causa raiz:** encaminhar diretamente `req.body` para o Prisma poderia permitir que o cliente alterasse propriedades internas, como `role` ou `ownerId`.
- **Componente afetado:** registo e operações de criação/atualização de clientes e livros.
- **Correção:** `validarCampos` compara as propriedades recebidas com uma allowlist específica. O `ownerId` é sempre definido a partir de `req.user.id`; o papel do registo é sempre `USER`.
- **Teste local:** autenticado como USER, enviar `POST /api/clientes` com `nome`, `email`, `estado` e `ownerId` de outra conta. Resultado esperado: `400`; nenhum cliente é criado e a propriedade não pode ser alterada. Enviar `role: "ADMIN"` no registo também deve ser rejeitado.

## 9. Endpoints principais

### Autenticação

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`

### Livros

- `GET /api/livros?page=1&limit=20` (público)
- `GET /api/livros/:id` (público)
- `POST /api/livros`, `PUT /api/livros/:id`, `DELETE /api/livros/:id` (ADMIN)

### Clientes

- `GET /api/clientes?page=1&limit=20`
- `GET /api/clientes/:id`
- `POST /api/clientes`
- `PUT /api/clientes/:id`
- `DELETE /api/clientes/:id`

### Empréstimos

- `GET /api/emprestimos?page=1&limit=20`
- `GET /api/emprestimos/:id`
- `POST /api/emprestimos`
- `POST /api/emprestimos/:id/devolver`

## 10. Testes e evidências

Depois de instalar dependências e executar `npx prisma generate`, correr os testes unitários de assinatura/expiração JWT:

```bash
cd backend
npm test
```

A coleção `tests/TP5-Seguranca.postman_collection.json` contém também os testes locais de autenticação, RBAC, IDOR e Mass Assignment. Configurar as variáveis da coleção e executar os pedidos pela ordem indicada.

Executar os restantes testes manuais com a API e a base de dados locais. Não usar contas, passwords ou tokens reais nas capturas de ecrã.

| Cenário | Papel/ator | Resultado esperado |
|---|---|---|
| Registo válido | Público | `201`, cria USER |
| Registo com email inválido/password curta | Público | `400` |
| Login válido | USER/ADMIN | `200`, cookie de sessão |
| Password errada/email inexistente | Público | `401`, mensagem genérica |
| Rota protegida sem cookie | Público | `401` |
| Cookie adulterado/expirado | Público | `401` |
| Criar livro | USER | `403` |
| Criar livro | ADMIN | `201` |
| Consultar cliente próprio | USER dono | `200` |
| Consultar cliente de outro USER | USER não dono | `404` |
| Alterar `ownerId` no body | USER | `400` |
| Registo com `role: ADMIN` | Público | `400` |
| Pedido JSON superior a 20 KB | Qualquer | `413`/erro de payload |
| Logout | USER/ADMIN | `204`, cookie removido |

As evidências finais devem incluir capturas do login, sessão ativa, logout, acesso recusado e testes Postman de IDOR e Mass Assignment. Preencher o resultado obtido após executar os testes no ambiente local.

## 11. Git e entregáveis

O projeto mantém a estrutura e o histórico Git do TP4. Antes da entrega:

```bash
git status
git add .
git commit -m "TP5: implementa segurança aplicacional"
git push origin main
```

O `.env` e `node_modules` não devem ser enviados para o GitHub. Registar no relatório/entrega o SHA do commit final.

## 12. Declaração de utilização de IA

Foi utilizada Inteligência Artificial como ferramenta de apoio à análise do enunciado, implementação e revisão de mecanismos de autenticação/autorização, validação, testes e documentação. A solução final deve ser executada, compreendida e validada pelo aluno antes da entrega.
