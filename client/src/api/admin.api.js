import { api } from './client.js'

export const fetchAdminProviders = (status, q, signal) => {
  const qs = new URLSearchParams()
  if (status) qs.set('status', status)
  if (q) qs.set('q', q)
  return api.get(`/admin/providers?${qs}`, { signal })
}
export const setProviderStatus = (id, status, reason) => api.post(`/admin/providers/${id}/status`, { status, reason })
export const fetchAdminReviews = (hidden, page, signal) => {
  const qs = new URLSearchParams()
  if (hidden !== undefined && hidden !== null) qs.set('hidden', String(hidden))
  if (page) qs.set('page', page)
  return api.get(`/admin/reviews?${qs}`, { signal })
}
export const setReviewVisibility = (id, hidden, reason) => api.post(`/admin/reviews/${id}/visibility`, { hidden, reason })
