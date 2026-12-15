import { api } from './client.js'

export const fetchCategories = (signal) => api.get('/catalogue/categories', { signal })
export const fetchCategory = (slug, signal) => api.get(`/catalogue/categories/${encodeURIComponent(slug)}`, { signal })
export const fetchPopular = (signal) => api.get('/catalogue/popular', { signal })
