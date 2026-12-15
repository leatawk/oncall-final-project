import { api } from './client.js'

export const fetchMe = (signal) => api.get('/auth/me', { signal })
export const login = (email, password) => api.post('/auth/login', { email, password })
export const register = (data) => api.post('/auth/register', data)
export const logout = () => api.post('/auth/logout')
