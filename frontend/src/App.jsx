import { useEffect, useState } from 'react'
import { pedidoAPI, itensDaPagina } from './services/api'
import Livros from './pages/Livros'
import Clientes from './pages/Clientes'
import Emprestimos from './pages/Emprestimos'
import './App.css'

function App() {
  const [pagina, setPagina] = useState('dashboard')
  const [user, setUser] = useState(null)
  const [aVerificarSessao, setAVerificarSessao] = useState(true)
  const [registo, setRegisto] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [erroAuth, setErroAuth] = useState('')
  const [aAutenticar, setAAutenticar] = useState(false)
  const [estatisticas, setEstatisticas] = useState({ livros: 0, clientes: 0, emprestimos: 0 })
  const [aCarregar, setACarregar] = useState(true)

  useEffect(() => {
    pedidoAPI('/auth/me')
      .then(data => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setAVerificarSessao(false))
    const terminarSessao = () => setUser(null)
    window.addEventListener('session-expired', terminarSessao)
    return () => window.removeEventListener('session-expired', terminarSessao)
  }, [])

  useEffect(() => {
    if (!user) return
    async function carregarEstatisticas() {
      setACarregar(true)
      try {
        const [livros, clientes, emprestimos] = await Promise.all([
          pedidoAPI('/livros'), pedidoAPI('/clientes'), pedidoAPI('/emprestimos'),
        ])
        setEstatisticas({
          livros: livros.total ?? itensDaPagina(livros).length,
          clientes: clientes.total ?? itensDaPagina(clientes).length,
          emprestimos: emprestimos.total ?? itensDaPagina(emprestimos).length,
        })
      } catch (error) { console.error('Erro ao carregar estatísticas:', error) }
      finally { setACarregar(false) }
    }
    carregarEstatisticas()
  }, [pagina, user])

  async function submeterAutenticacao(event) {
    event.preventDefault()
    setErroAuth('')
    setAAutenticar(true)
    try {
      const data = await pedidoAPI(registo ? '/auth/register' : '/auth/login', {
        method: 'POST', body: JSON.stringify({ email, password }),
      })
      setUser(data.user)
      setPassword('')
    } catch (error) { setErroAuth(error.message) }
    finally { setAAutenticar(false) }
  }

  async function terminarSessao() {
    try { await pedidoAPI('/auth/logout', { method: 'POST' }) }
    finally { setUser(null); setPagina('dashboard') }
  }

  if (aVerificarSessao) return <div className="auth-screen"><p>A verificar sessão...</p></div>

  if (!user) return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={submeterAutenticacao}>
        <div className="brand-icon auth-brand-icon">B</div>
        <h1>BookWise</h1>
        <p>{registo ? 'Cria a tua conta para aceder à biblioteca.' : 'Inicia sessão para continuar.'}</p>
        {erroAuth && <div className="mensagem-erro" role="alert">{erroAuth}</div>}
        <label htmlFor="auth-email">Email</label>
        <input id="auth-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
        <label htmlFor="auth-password">Palavra-passe</label>
        <input id="auth-password" type="password" autoComplete={registo ? 'new-password' : 'current-password'} minLength="10" required value={password} onChange={event => setPassword(event.target.value)} />
        {registo && <small>A palavra-passe deve ter pelo menos 10 caracteres.</small>}
        <button className="btn-primary auth-submit" disabled={aAutenticar}>{aAutenticar ? 'A processar...' : registo ? 'Criar conta' : 'Entrar'}</button>
        <button type="button" className="auth-toggle" onClick={() => { setRegisto(!registo); setErroAuth('') }}>
          {registo ? 'Já tens conta? Inicia sessão' : 'Ainda não tens conta? Regista-te'}
        </button>
      </form>
    </div>
  )

  const menu = [
    { id: 'dashboard', nome: 'Painel', icon: '⌂' },
    { id: 'livros', nome: 'Livros', icon: '▤' },
    { id: 'clientes', nome: 'Clientes', icon: '♙' },
    { id: 'emprestimos', nome: 'Empréstimos', icon: '↗' },
  ]
  const titulos = { dashboard: 'Painel principal', livros: 'Gestão de livros', clientes: 'Gestão de clientes', emprestimos: 'Gestão de empréstimos' }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon">B</div><div><h2>BookWise</h2><span>Gestão de biblioteca</span></div></div>
        <p className="menu-label">MENU PRINCIPAL</p>
        <nav>{menu.map(item => <button key={item.id} className={`menu-item ${pagina === item.id ? 'active' : ''}`} onClick={() => setPagina(item.id)}><span>{item.icon}</span>{item.nome}</button>)}</nav>
        <div className="sidebar-footer"><div className="avatar">{user.email.slice(0, 1).toUpperCase()}</div><div><strong>{user.email}</strong><span>{user.role === 'ADMIN' ? 'Administrador' : 'Utilizador'}</span></div></div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div><span className="breadcrumb">Biblioteca / {titulos[pagina]}</span><h1>{titulos[pagina]}</h1></div>
          <div className="topbar-actions"><div className="status"><span className="status-dot"></span>{user.role}</div><button className="btn-logout" onClick={terminarSessao}>Terminar sessão</button></div>
        </header>
        {pagina === 'dashboard' && <section>
          <div className="welcome"><div><span>GESTÃO DA BIBLIOTECA</span><h2>Bem-vindo ao BookWise 👋</h2><p>Gere livros, clientes e empréstimos num só lugar.</p></div><div className="welcome-icon">📚</div></div>
          <div className="stats">
            <div className="stat-card"><span className="stat-icon purple">▤</span><p>Total de livros</p><h3>{aCarregar ? '...' : estatisticas.livros}</h3><small>Livros registados</small></div>
            <div className="stat-card"><span className="stat-icon blue">♙</span><p>Total de clientes</p><h3>{aCarregar ? '...' : estatisticas.clientes}</h3><small>Clientes associados à tua conta</small></div>
            <div className="stat-card"><span className="stat-icon orange">↗</span><p>Empréstimos</p><h3>{aCarregar ? '...' : estatisticas.emprestimos}</h3><small>Empréstimos visíveis para a tua conta</small></div>
          </div>
          <div className="content-card"><h3>Acesso rápido</h3><p>Escolhe uma área para começares.</p><div className="quick-actions"><button onClick={() => setPagina('livros')}>📚 Consultar livros</button><button onClick={() => setPagina('clientes')}>👥 Consultar clientes</button><button onClick={() => setPagina('emprestimos')}>↗ Consultar empréstimos</button></div></div>
        </section>}
        {pagina === 'livros' && <Livros role={user.role} />}
        {pagina === 'clientes' && <Clientes />}
        {pagina === 'emprestimos' && <Emprestimos />}
      </main>
    </div>
  )
}
export default App
