const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

export async function pedidoAPI(endpoint, options = {}) {
  const resposta = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  const texto = await resposta.text()
  let dados = null
  if (texto) {
    try { dados = JSON.parse(texto) }
    catch { dados = { detail: 'A API devolveu uma resposta inválida.' } }
  }

  if (!resposta.ok) {
    if (resposta.status === 401 && !endpoint.startsWith('/auth/')) {
      window.dispatchEvent(new Event('session-expired'))
    }
    throw new Error(dados?.detail || dados?.title || `Erro ${resposta.status}`)
  }

  return dados
}

export function itensDaPagina(resultado) {
  return Array.isArray(resultado) ? resultado : (resultado?.items || [])
}
