import { api } from './client.js'

// params: { service, category, q, lat, lng, radius, maxPrice, includeQuote, minRating, availableOn, providerType, sort, page }
export function searchProviders(params, signal) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, v)
  })
  return api.get(`/providers/search?${qs}`, { signal })
}

// sort: 'rated' (best rated) or 'popular' (most reviewed)
export const fetchFeatured = (sort, signal) => api.get(`/providers/featured${sort ? `?sort=${sort}` : ''}`, { signal })

export function fetchProvider(id, point, signal) {
  const qs = point ? `?lat=${point.lat}&lng=${point.lng}` : ''
  return api.get(`/providers/${encodeURIComponent(id)}${qs}`, { signal })
}

export const fetchProviderReviews = (id, page, signal) =>
  api.get(`/providers/${encodeURIComponent(id)}/reviews?page=${page}`, { signal })
