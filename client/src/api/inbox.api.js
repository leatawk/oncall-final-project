import { api } from './client.js'

// Requests sent to the logged-in professional
export const fetchInbox = (bucket, signal) => api.get(`/provider/requests${bucket ? `?bucket=${bucket}` : ''}`, { signal })
export const fetchInboxItem = (id, signal) => api.get(`/provider/requests/${encodeURIComponent(id)}`, { signal })
export const sendQuotation = (id, data) => api.post(`/provider/requests/${encodeURIComponent(id)}/quotations`, data)
export const declineRequest = (id) => api.post(`/provider/requests/${encodeURIComponent(id)}/decline`)
