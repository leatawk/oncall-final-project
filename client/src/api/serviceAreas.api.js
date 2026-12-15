import { api } from './client.js'

// The logged-in provider's coverage areas
export const fetchMyAreas = (signal) => api.get('/providers/me/service-areas', { signal })
export const createArea = (data) => api.post('/providers/me/service-areas', data)
export const updateArea = (id, data) => api.put(`/providers/me/service-areas/${id}`, data)
export const deleteArea = (id) => api.delete(`/providers/me/service-areas/${id}`)
