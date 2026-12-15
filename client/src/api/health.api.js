import { api } from './client.js'

export function fetchHealth(signal) {
  return api.get('/health', { signal })
}
