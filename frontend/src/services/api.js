
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

export async function pedidoAPI(endpoint, options = {}) {
  const resposta = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  const texto = await resposta.text()
  const dados = texto ? JSON.parse(texto) : null

  if (!resposta.ok) {
    throw new Error(
      dados?.detail || dados?.title || `Erro ${resposta.status}`
    )
  }

  return dados
}
