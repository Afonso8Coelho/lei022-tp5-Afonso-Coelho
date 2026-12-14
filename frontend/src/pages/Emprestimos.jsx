
import { useEffect, useState } from 'react'
import { pedidoAPI, itensDaPagina } from '../services/api'

function Emprestimos() {
  const [emprestimos, setEmprestimos] = useState([])
  const [clientes, setClientes] = useState([])
  const [livros, setLivros] = useState([])
  const [pesquisa, setPesquisa] = useState('')
  const [aCarregar, setACarregar] = useState(true)
  const [erro, setErro] = useState('')
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [aGuardar, setAGuardar] = useState(false)

  const [formulario, setFormulario] = useState({
    clienteId: '',
    livroId: '',
  })

  async function carregarDados() {
    try {
      setACarregar(true)
      setErro('')

      const [dadosEmprestimos, dadosClientes, dadosLivros] =
        await Promise.all([
          pedidoAPI('/emprestimos'),
          pedidoAPI('/clientes'),
          pedidoAPI('/livros'),
        ])

      setEmprestimos(itensDaPagina(dadosEmprestimos))
      setClientes(itensDaPagina(dadosClientes))
      setLivros(itensDaPagina(dadosLivros))
    } catch (error) {
      setErro(error.message)
    } finally {
      setACarregar(false)
    }
  }

  useEffect(() => {
    carregarDados()
  }, [])

  async function guardarEmprestimo(event) {
    event.preventDefault()

    if (!formulario.clienteId || !formulario.livroId) {
      setErro('Seleciona um cliente e um livro.')
      return
    }

    try {
      setAGuardar(true)
      setErro('')

      await pedidoAPI('/emprestimos', {
        method: 'POST',
        body: JSON.stringify({
          clienteId: Number(formulario.clienteId),
          livroId: Number(formulario.livroId),
        }),
      })

      setMostrarFormulario(false)
      setFormulario({ clienteId: '', livroId: '' })
      await carregarDados()
    } catch (error) {
      setErro(error.message)
    } finally {
      setAGuardar(false)
    }
  }

  async function devolverEmprestimo(id) {
    if (!window.confirm('Confirmas a devolução deste livro?')) {
      return
    }

    try {
      setErro('')

      await pedidoAPI(`/emprestimos/${id}/devolver`, {
        method: 'POST',
      })

      await carregarDados()
    } catch (error) {
      setErro(error.message)
    }
  }

  const emprestimosFiltrados = emprestimos.filter((emprestimo) =>
    JSON.stringify(emprestimo)
      .toLowerCase()
      .includes(pesquisa.toLowerCase())
  )

  const livrosDisponiveis = livros.filter(
    (livro) => livro.estado === 'disponivel'
  )

  return (
    <div className="livros-page">
      <div className="livros-toolbar">
        <div>
          <h2>Empréstimos</h2>
          <p>Consulta e gere os empréstimos da biblioteca.</p>
        </div>

        <button
          className="btn-primary"
          onClick={() => setMostrarFormulario(true)}
        >
          + Novo empréstimo
        </button>
      </div>

      <div className="livros-search">
        <input
          type="search"
          placeholder="Pesquisar empréstimos..."
          value={pesquisa}
          onChange={(event) => setPesquisa(event.target.value)}
        />
        <span>{emprestimosFiltrados.length} empréstimos</span>
      </div>

      {erro && <div className="mensagem-erro" role="alert">{erro}</div>}

      {aCarregar ? (
        <div className="estado-pagina">A carregar empréstimos...</div>
      ) : emprestimosFiltrados.length === 0 ? (
        <div className="estado-pagina">
          <span>📚</span>
          <h3>Não foram encontrados empréstimos</h3>
          <p>Podes criar um novo empréstimo através do botão acima.</p>
        </div>
      ) : (
        <div className="livros-grid">
          {emprestimosFiltrados.map((emprestimo) => {
            const livro = emprestimo.livro
            const cliente = emprestimo.cliente

            const devolvido = Boolean(
              emprestimo.devolvidoEm || emprestimo.dataDevolucao
            )

            return (
              <article className="livro-card" key={emprestimo.id}>
                <div className="livro-card-top">
                  <span className="livro-icon">📚</span>
                  <span className={`estado ${devolvido ? 'estado-disponivel' : 'estado-emprestado'}`}>
                    {devolvido ? 'Devolvido' : 'Ativo'}
                  </span>
                </div>

                <h3>{livro?.titulo || `Livro #${emprestimo.livroId}`}</h3>
                <p className="livro-autor">
                  Cliente: {cliente?.nome || `#${emprestimo.clienteId}`}
                </p>
                <p className="livro-id">
                  Empréstimo #{emprestimo.id}
                </p>

                {!devolvido && (
                  <div className="livro-acoes">
                    <button
                      onClick={() => devolverEmprestimo(emprestimo.id)}
                    >
                      Devolver livro
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {mostrarFormulario && (
        <div className="modal-fundo">
          <form className="modal" onSubmit={guardarEmprestimo}>
            <h2>Novo empréstimo</h2>

            <label htmlFor="clienteId">Cliente</label>
            <select
              id="clienteId"
              required
              value={formulario.clienteId}
              onChange={(event) =>
                setFormulario({
                  ...formulario,
                  clienteId: event.target.value,
                })
              }
            >
              <option value="">Seleciona um cliente</option>
              {clientes
                .filter((cliente) => cliente.estado === 'ativo')
                .map((cliente) => (
                  <option key={cliente.id} value={cliente.id}>
                    {cliente.nome}
                  </option>
                ))}
            </select>

            <label htmlFor="livroId">Livro</label>
            <select
              id="livroId"
              required
              value={formulario.livroId}
              onChange={(event) =>
                setFormulario({
                  ...formulario,
                  livroId: event.target.value,
                })
              }
            >
              <option value="">Seleciona um livro</option>
              {livrosDisponiveis.map((livro) => (
                <option key={livro.id} value={livro.id}>
                  {livro.titulo}
                </option>
              ))}
            </select>

            {livrosDisponiveis.length === 0 && (
              <p>Não existem livros disponíveis para empréstimo.</p>
            )}

            <div className="modal-acoes">
              <button
                type="button"
                className="btn-cancelar"
                onClick={() => setMostrarFormulario(false)}
              >
                Cancelar
              </button>
              <button
                className="btn-primary"
                disabled={aGuardar || livrosDisponiveis.length === 0}
              >
                {aGuardar ? 'A guardar...' : 'Criar empréstimo'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Emprestimos
