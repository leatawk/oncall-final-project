import { api } from './client.js'

// A customer's own review of a business: read, write once, change, delete
export const fetchMyReview = (providerId, signal) => api.get(`/providers/${encodeURIComponent(providerId)}/reviews/mine`, { signal })
export const createReview = (providerId, body) => api.post(`/providers/${encodeURIComponent(providerId)}/reviews`, body)
export const updateReview = (id, body) => api.put(`/reviews/${encodeURIComponent(id)}`, body)
export const deleteReview = (id) => api.delete(`/reviews/${encodeURIComponent(id)}`)
