// The ONE place that talks HTTP to the Express API.
// Every feature file (health.api.js, auth.api.js, ...) calls apiRequest().
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api'

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

const UNREACHABLE = 'The OnCall server is not responding. Start the backend with "npm run dev" in the server folder.'
const TOO_SLOW = 'The server took too long to answer. Check your connection and try again.'
const DEFAULT_TIMEOUT_MS = 20000

// Every request gives up after `timeoutMs`, so no loading indicator can spin forever.
// The caller's own `signal` (leaving a page, a newer search) still cancels it as before.
export async function apiRequest(path, { method = 'GET', body, signal, headers, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const forwardAbort = () => controller.abort()
  if (signal?.aborted) controller.abort()
  else signal?.addEventListener('abort', forwardAbort, { once: true })

  let response
  let data = null
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      signal: controller.signal,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
    if (response.headers.get('content-type')?.includes('application/json')) data = await response.json()
  } catch (err) {
    if (timedOut) throw new ApiError(TOO_SLOW, 0, { error: { details: { code: 'TIMEOUT' } } })
    if (err.name === 'AbortError') throw err
    if (response) throw new ApiError(`The server sent an unreadable answer (HTTP ${response.status}).`, response.status)
    throw new ApiError(UNREACHABLE, 0)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', forwardAbort)
  }

  const isJson = data !== null

  if (!response.ok) {
    // The Vite proxy answers with a non-JSON 5xx when Express is not running.
    if (!isJson && response.status >= 500) throw new ApiError(UNREACHABLE, response.status)
    throw new ApiError(data?.error?.message ?? `Request failed (HTTP ${response.status})`, response.status, data)
  }
  return data
}

export const api = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
  put: (path, body, options) => apiRequest(path, { ...options, method: 'PUT', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
}
