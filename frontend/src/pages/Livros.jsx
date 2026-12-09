
import { useEffect, useState } from 'react'
import { pedidoAPI } from '../services/api'

function Livros() {
  const [livros, setLivros] = useState([])
  const [pesquisa, setPesquisa] = useState('')
  const [aCarregar, setACarregar] = useState(true)
  const [erro, setErro] = useState('')
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [livroEditado, setLivroEditado] = useState(null)
  const [aGuardar, setAGuardar] = useState(false)

  const [formulario, setFormulario] = useState({
    titulo: '',
    autor: '',
    estado: 'disponivel',
  })

  async function carregarLivros() {
    try {
      setACarregar(true)
      setErro('')
      const dados = await pedidoAPI('/livros')
      setLivros(dados)
    } catch (error) {
      setErro(error.message)
    } finally {
      setACarregar(false)
    }
  }

  useEffect(() => {
    carregarLivros()
  }, [])

  function abrirNovoLivro() {
    setLivroEditado(null)

    setFormulario({
        titulo: '',
        autor: '',
        estado: 'disponivel',
    })

    setMostrarFormulario(true)
    }

  function abrirEdicao(livro) {
    setLivroEditado(livro)
    setFormulario({
      titulo: livro.titulo,
      autor: livro.autor,
      estado: livro.estado,
    })
    setMostrarFormulario(true)
  }

  async function guardarLivro(event) {
    event.preventDefault()

    if (!formulario.titulo.trim() || !formulario.autor.trim()) {
      setErro('Preenche o título e o autor.')
      return
    }

    try {
      setAGuardar(true)
      setErro('')

      if (livroEditado) {
        await pedidoAPI(`/livros/${livroEditado.id}`, {
          method: 'PUT',
          body: JSON.stringify(formulario),
        })
      } else {
        await pedidoAPI('/livros', {
          method: 'POST',
          body: JSON.stringify(formulario),
        })
      }

      setMostrarFormulario(false)
      await carregarLivros()
    } catch (error) {
      setErro(error.message)
    } finally {
      setAGuardar(false)
    }
  }

  async function eliminarLivro(id) {
    if (!window.confirm('Tens a certeza de que queres eliminar este livro?')) {
      return
    }

    try {
      setErro('')
      await pedidoAPI(`/livros/${id}`, {
        method: 'DELETE',
      })
      await carregarLivros()
    } catch (error) {
      setErro(error.message)
    }
  }

  const livrosFiltrados = livros.filter((livro) =>
    `${livro.titulo} ${livro.autor}`
      .toLowerCase()
      .includes(pesquisa.toLowerCase())
  )

  return (
    <div className="livros-page">
      <div className="livros-toolbar">
        <div>
          <h2>Os teus livros</h2>
          <p>Consulta e gere os livros da biblioteca.</p>
        </div>

        <button className="btn-primary" onClick={abrirNovoLivro}>
          + Adicionar livro
        </button>
      </div>

      <div className="livros-search">
        <input
          type="search"
          placeholder="Pesquisar por título ou autor..."
          value={pesquisa}
          onChange={(event) => setPesquisa(event.target.value)}
        />
        <span>{livrosFiltrados.length} livros</span>
      </div>

      {erro && (
        <div className="mensagem-erro" role="alert">
          {erro}
        </div>
      )}

      {aCarregar ? (
        <div className="estado-pagina">A carregar livros...</div>
      ) : livrosFiltrados.length === 0 ? (
        <div className="estado-pagina">
          <span>📚</span>
          <h3>Não foram encontrados livros</h3>
          <p>Experimenta alterar a pesquisa ou adicionar um livro.</p>
        </div>
      ) : (
        <div className="livros-grid">
          {livrosFiltrados.map((livro) => (
            <article className="livro-card" key={livro.id}>
              <div className="livro-card-top">
                <span className="livro-icon">📖</span>
                <span className={`estado estado-${livro.estado}`}>
                  {livro.estado}
                </span>
              </div>

              <h3>{livro.titulo}</h3>
              <p className="livro-autor">{livro.autor}</p>
              <p className="livro-id">Livro #{livro.id}</p>

              <div className="livro-acoes">
                <button onClick={() => abrirEdicao(livro)}>
                  Editar
                </button>
                <button
                  className="btn-eliminar"
                  onClick={() => eliminarLivro(livro.id)}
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
          <form className="modal" onSubmit={guardarLivro}>
            <h2>{livroEditado ? 'Editar livro' : 'Adicionar livro'}</h2>

            <label htmlFor="titulo">Título</label>
            <input
              id="titulo"
              type="text"
              maxLength="200"
              required
              value={formulario.titulo}
              onChange={(event) =>
                setFormulario({ ...formulario, titulo: event.target.value })
              }
            />

            <label htmlFor="autor">Autor</label>
            <input
              id="autor"
              type="text"
              maxLength="150"
              required
              value={formulario.autor}
              onChange={(event) =>
                setFormulario({ ...formulario, autor: event.target.value })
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
              <option value="disponivel">Disponível</option>
              <option value="emprestado">Emprestado</option>
              <option value="avariado">Avariado</option>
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

export default Livros
