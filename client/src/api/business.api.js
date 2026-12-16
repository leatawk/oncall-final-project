import { api } from './client.js'

// The logged-in provider's own business listing
export const fetchMyBusiness = (signal) => api.get('/providers/me', { signal })
export const saveBusinessDetails = (data) => api.put('/providers/me', data)
export const saveBusinessServices = (services) => api.put('/providers/me/services', { services })
export const saveBusinessHours = (hours) => api.put('/providers/me/hours', { hours })
export const uploadBusinessLogo = (image) => api.put('/providers/me/logo', { image }, { timeoutMs: 30000 })
export const saveAutoReply = (body) => api.put('/providers/me/auto-reply', body)
export const removeBusinessLogo = () => api.delete('/providers/me/logo')
