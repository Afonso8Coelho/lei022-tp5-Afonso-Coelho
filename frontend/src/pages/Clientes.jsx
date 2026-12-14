
import { useEffect, useState } from 'react'
import { pedidoAPI, itensDaPagina } from '../services/api'

function Clientes() {
  const [clientes, setClientes] = useState([])
  const [pesquisa, setPesquisa] = useState('')
  const [aCarregar, setACarregar] = useState(true)
  const [erro, setErro] = useState('')
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [clienteEditado, setClienteEditado] = useState(null)
  const [aGuardar, setAGuardar] = useState(false)

  const [formulario, setFormulario] = useState({
    nome: '',
    email: '',
    estado: 'ativo',
  })

  async function carregarClientes() {
    try {
      setACarregar(true)
      setErro('')
      const dados = await pedidoAPI('/clientes')
      setClientes(itensDaPagina(dados))
    } catch (error) {
      setErro(error.message)
    } finally {
      setACarregar(false)
    }
  }

  useEffect(() => {
    carregarClientes()
  }, [])

  function abrirNovoCliente() {
    setClienteEditado(null)
    setFormulario({ nome: '', email: '', estado: 'ativo' })
    setMostrarFormulario(true)
  }

  function abrirEdicao(cliente) {
    setClienteEditado(cliente)
    setFormulario({
      nome: cliente.nome,
      email: cliente.email,
      estado: cliente.estado,
    })
    setMostrarFormulario(true)
  }

  async function guardarCliente(event) {
    event.preventDefault()

    if (!formulario.nome.trim() || !formulario.email.trim()) {
      setErro('Preenche o nome e o email.')
      return
    }

    try {
      setAGuardar(true)
      setErro('')

      if (clienteEditado) {
        await pedidoAPI(`/clientes/${clienteEditado.id}`, {
          method: 'PUT',
          body: JSON.stringify(formulario),
        })
      } else {
        await pedidoAPI('/clientes', {
          method: 'POST',
          body: JSON.stringify(formulario),
        })
      }

      setMostrarFormulario(false)
      await carregarClientes()
    } catch (error) {
      setErro(error.message)
    } finally {
      setAGuardar(false)
    }
  }

  async function eliminarCliente(id) {
    if (!window.confirm('Tens a certeza de que queres eliminar este cliente?')) {
      return
    }

    try {
      setErro('')
      await pedidoAPI(`/clientes/${id}`, { method: 'DELETE' })
      await carregarClientes()
    } catch (error) {
      setErro(error.message)
    }
  }

  const clientesFiltrados = clientes.filter((cliente) =>
    `${cliente.nome} ${cliente.email}`
      .toLowerCase()
      .includes(pesquisa.toLowerCase())
  )

  return (
    <div className="livros-page">
      <div className="livros-toolbar">
        <div>
          <h2>Os teus clientes</h2>
          <p>Consulta e gere os clientes da biblioteca.</p>
        </div>

        <button className="btn-primary" onClick={abrirNovoCliente}>
          + Adicionar cliente
        </button>
      </div>

      <div className="livros-search">
        <input
          type="search"
          placeholder="Pesquisar por nome ou email..."
          value={pesquisa}
          onChange={(event) => setPesquisa(event.target.value)}
        />
        <span>{clientesFiltrados.length} clientes</span>
      </div>

      {erro && <div className="mensagem-erro" role="alert">{erro}</div>}

      {aCarregar ? (
        <div className="estado-pagina">A carregar clientes...</div>
      ) : clientesFiltrados.length === 0 ? (
        <div className="estado-pagina">
          <span>👥</span>
          <h3>Não foram encontrados clientes</h3>
          <p>Experimenta alterar a pesquisa ou adicionar um cliente.</p>
        </div>
      ) : (
        <div className="livros-grid">
          {clientesFiltrados.map((cliente) => (
            <article className="livro-card" key={cliente.id}>
              <div className="livro-card-top">
                <span className="livro-icon">👤</span>
                <span className={`estado estado-${cliente.estado}`}>
                  {cliente.estado}
                </span>
              </div>

              <h3>{cliente.nome}</h3>
              <p className="livro-autor">{cliente.email}</p>
              <p className="livro-id">Cliente #{cliente.id}</p>

              <div className="livro-acoes">
                <button onClick={() => abrirEdicao(cliente)}>Editar</button>
                <button
                  className="btn-eliminar"
                  onClick={() => eliminarCliente(cliente.id)}
                >
                  Eliminar
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {mostrarFormulario && (
        <div className="modal-fundo">
          <form className="modal" onSubmit={guardarCliente}>
            <h2>{clienteEditado ? 'Editar cliente' : 'Adicionar cliente'}</h2>

            <label htmlFor="nome">Nome</label>
            <input
              id="nome"
              type="text"
              maxLength="150"
              required
              value={formulario.nome}
              onChange={(event) =>
                setFormulario({ ...formulario, nome: event.target.value })
              }
            />

            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              required
              value={formulario.email}
              onChange={(event) =>
                setFormulario({ ...formulario, email: event.target.value })
              }
            />

            <label htmlFor="estado">Estado</label>
            <select
              id="estado"
              value={formulario.estado}
              onChange={(event) =>
                setFormulario({ ...formulario, estado: event.target.value })
              }
            >
              <option value="ativo">Ativo</option>
              <option value="inativo">Inativo</option>
            </select>

            <div className="modal-acoes">
              <button
                type="button"
                className="btn-cancelar"
                onClick={() => setMostrarFormulario(false)}
              >
                Cancelar
              </button>
              <button className="btn-primary" disabled={aGuardar}>
                {aGuardar ? 'A guardar...' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Clientes
