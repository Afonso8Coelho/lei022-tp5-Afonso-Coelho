
import { useEffect, useState } from 'react'
import { pedidoAPI } from './services/api'
import Livros from './pages/Livros'
import Clientes from './pages/Clientes'
import Emprestimos from './pages/Emprestimos'
import './App.css'

function App() {
  const [pagina, setPagina] = useState('dashboard')

  const [estatisticas, setEstatisticas] = useState({
  livros: 0,
  clientes: 0,
  emprestimos: 0,
})

const [aCarregar, setACarregar] = useState(true)

useEffect(() => {
  async function carregarEstatisticas() {
    try {
      const [livros, clientes, emprestimos] = await Promise.all([
        pedidoAPI('/livros'),
        pedidoAPI('/clientes'),
        pedidoAPI('/emprestimos'),
      ])

      setEstatisticas({
        livros: livros.length,
        clientes: clientes.length,
        emprestimos: emprestimos.length,
      })
    } catch (error) {
      console.error('Erro ao carregar estatísticas:', error)
    } finally {
      setACarregar(false)
    }
  }

  carregarEstatisticas()
}, [pagina])

  const menu = [
    { id: 'dashboard', nome: 'Painel', icon: '⌂' },
    { id: 'livros', nome: 'Livros', icon: '▤' },
    { id: 'clientes', nome: 'Clientes', icon: '♙' },
    { id: 'emprestimos', nome: 'Empréstimos', icon: '↗' },
  ]

  const titulos = {
    dashboard: 'Painel principal',
    livros: 'Gestão de livros',
    clientes: 'Gestão de clientes',
    emprestimos: 'Gestão de empréstimos',
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">B</div>
          <div>
            <h2>BookWise</h2>
            <span>Gestão de biblioteca</span>
          </div>
        </div>

        <p className="menu-label">MENU PRINCIPAL</p>

        <nav>
          {menu.map((item) => (
            <button
              key={item.id}
              className={`menu-item ${pagina === item.id ? 'active' : ''}`}
              onClick={() => setPagina(item.id)}
            >
              <span>{item.icon}</span>
              {item.nome}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="avatar">AC</div>
          <div>
            <strong>Afonso Coelho</strong>
            <span>Administrador</span>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="breadcrumb">
              Biblioteca / {titulos[pagina]}
            </span>
            <h1>{titulos[pagina]}</h1>
          </div>
          <div className="status">
            <span className="status-dot"></span>
            Painel de gestão
          </div>
        </header>

        {pagina === 'dashboard' && (
          <section>
            <div className="welcome">
              <div>
                <span>GESTÃO DA BIBLIOTECA</span>
                <h2>Bem-vindo ao BookWise 👋</h2>
                <p>Gere os teus livros, clientes e empréstimos num só lugar.</p>
              </div>
              <div className="welcome-icon">📚</div>
            </div>

            <div className="stats">
              <div className="stat-card">
                <span className="stat-icon purple">▤</span>
                <p>Total de livros</p>
                <h3>{aCarregar ? '...' : estatisticas.livros}</h3>
                <small>Livros registados</small>
              </div>
              <div className="stat-card">
                <span className="stat-icon blue">♙</span>
                <p>Total de clientes</p>
                <h3>{aCarregar ? '...' : estatisticas.clientes}</h3>
                <small>Clientes registados</small>
              </div>
              <div className="stat-card">
                <span className="stat-icon orange">↗</span>
                <p>Empréstimos</p>
                <h3>{aCarregar ? '...' : estatisticas.emprestimos}</h3>
                <small>Empréstimos registados</small>
              </div>
            </div>

            <div className="content-card">
              <h3>Acesso rápido</h3>
              <p>Escolhe uma área para começares a gerir a biblioteca.</p>
              <div className="quick-actions">
                <button onClick={() => setPagina('livros')}>📚 Consultar livros</button>
                <button onClick={() => setPagina('clientes')}>👥 Consultar clientes</button>
                <button onClick={() => setPagina('emprestimos')}>↗ Consultar empréstimos</button>
              </div>
            </div>
          </section>
        )}

        {pagina === 'livros' && <Livros />}

        {pagina === 'clientes' && <Clientes />}

        {pagina === 'emprestimos' && <Emprestimos />}
      </main>
    </div>
  )
} 

export default App
