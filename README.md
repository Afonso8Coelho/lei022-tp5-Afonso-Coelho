# TP4 — Aplicação Web com React integrada com API REST

**LEI022 — Laboratório de Desenvolvimento de Software · 2026/27 · 3.º ano · Trabalho individual**

**Autor:** Afonso Coelho

## Descrição

Este projeto dá continuidade ao desenvolvimento da API REST iniciado nos trabalhos anteriores, acrescentando uma aplicação Web desenvolvida em React.

A aplicação permite gerir livros, clientes e empréstimos através de uma interface gráfica, comunicando com a API REST desenvolvida em Node.js e Express. Os dados são persistidos numa base de dados PostgreSQL através do Prisma ORM.

O objetivo é disponibilizar uma interface simples e responsiva que permita consultar, criar, editar e eliminar registos, bem como gerir empréstimos e devoluções.

## Tecnologias utilizadas

### Backend
- Node.js
- Express.js
- PostgreSQL
- Prisma ORM
- GraphQL

### Frontend
- React
- Vite
- JavaScript
- CSS
- Fetch API para comunicação com o backend

### Ferramentas
- Visual Studio Code
- Postman
- Git e GitHub

## Requisitos

- Node.js (versão LTS) e npm
- PostgreSQL em execução
- Navegador Web atualizado

## Instalação e configuração

### 1. Backend

Entrar na pasta do backend e instalar as dependências:

```bash
cd backend
npm install
```

Criar o ficheiro `.env` com a configuração da base de dados:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/DBNAME?schema=public"
PORT=3000
```

Aplicar as migrações e gerar o cliente Prisma:

```bash
npx prisma migrate deploy
npx prisma generate
```

### 2. Frontend

Abrir outro terminal, entrar na pasta do frontend e instalar as dependências:

```bash
cd frontend
npm install
```

Criar o ficheiro `.env` com o endereço da API:

```env
VITE_API_URL=http://localhost:3000/api
```

O ficheiro `.env` não deve ser partilhado nem enviado para o GitHub. Existe um ficheiro `.env.example` com a configuração de exemplo.

## Execução da aplicação

É necessário manter o backend e o frontend em execução, utilizando dois terminais.

### Terminal 1 — Backend

```bash
cd backend
npm start
```

A API fica disponível em:

`http://localhost:3000`

### Terminal 2 — Frontend

```bash
cd frontend
npm run dev
```

A aplicação Web fica disponível em:

`http://localhost:5173`

## Funcionalidades implementadas

### Dashboard

- Apresentação de estatísticas da aplicação.
- Número total de livros.
- Número total de clientes.
- Número total de empréstimos.
- Navegação entre as diferentes áreas da aplicação.

### Gestão de livros

- Consultar a lista de livros.
- Pesquisar livros pelo título ou autor.
- Adicionar novos livros.
- Editar livros existentes.
- Eliminar livros.
- Consultar o estado de cada livro.

### Gestão de clientes

- Consultar a lista de clientes.
- Pesquisar clientes pelo nome ou email.
- Adicionar novos clientes.
- Editar clientes existentes.
- Eliminar clientes.
- Consultar o estado de cada cliente.

### Gestão de empréstimos

- Consultar os empréstimos existentes.
- Criar novos empréstimos.
- Selecionar clientes e livros disponíveis.
- Registar a devolução de livros.
- Consultar o estado dos empréstimos.

## Comunicação com a API

A comunicação entre o frontend e o backend é realizada através de pedidos HTTP utilizando a Fetch API.

A lógica de comunicação está centralizada no ficheiro:

`frontend/src/services/api.js`

O endereço da API é configurado através da variável de ambiente `VITE_API_URL`, evitando a repetição de URLs no código.

Os pedidos permitem consultar e alterar os dados, mantendo a aplicação sincronizada com a base de dados.

## Endpoints REST utilizados

**Livros:**

- `GET /api/livros`
- `GET /api/livros/:id`
- `POST /api/livros`
- `PUT /api/livros/:id`
- `DELETE /api/livros/:id`

**Clientes:**

- `GET /api/clientes`
- `GET /api/clientes/:id`
- `POST /api/clientes`
- `PUT /api/clientes/:id`
- `DELETE /api/clientes/:id`

**Empréstimos:**

- `GET /api/emprestimos`
- `GET /api/emprestimos/:id`
- `POST /api/emprestimos`
- `POST /api/emprestimos/:id/devolver`

## Estrutura do projeto

```text
lei022-tp4-Afonso-Coelho/
│
├── backend/
│   ├── server.js
│   ├── graphql/
│   ├── prisma/
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Livros.jsx
│   │   │   ├── Clientes.jsx
│   │   │   └── Emprestimos.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── index.css
│   ├── .env.example
│   └── package.json
│
├── tests/
├── .gitignore
└── README.md
```

## Testes e validação

A aplicação deve ser testada com o backend em execução.

Os principais testes de integração incluem:

- Consultar os livros, clientes e empréstimos.
- Criar um livro e confirmar que aparece na lista.
- Editar os dados de um livro.
- Eliminar um livro.
- Criar e editar clientes.
- Criar um empréstimo.
- Registar a devolução de um livro.
- Confirmar que os dados permanecem guardados após atualizar a página.
- Verificar o comportamento da aplicação quando a API não está disponível.
- Testar a apresentação em diferentes tamanhos de ecrã.

**Resultados dos testes:** a preencher após a realização e validação dos testes finais.

## Declaração de utilização de Inteligência Artificial

Durante o desenvolvimento deste trabalho foi utilizada Inteligência Artificial como ferramenta de apoio.

A IA foi utilizada para esclarecimento de dúvidas, apoio na implementação da aplicação React, organização dos componentes, comunicação com a API REST, identificação e correção de erros e melhoria da documentação.

O código sugerido foi analisado e adaptado ao projeto. O aluno é responsável pela solução final e pela validação do seu funcionamento.