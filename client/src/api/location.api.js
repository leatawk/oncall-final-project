import { api } from './client.js'

// Address search and reverse geocoding: Photon (OpenStreetMap data), called through the
// OnCall server. Short timeouts, so a slow lookup ends with a clear message instead of
// a spinner that never stops.
export const searchPlaces = (query, signal) =>
  api.get(`/geocode/search?q=${encodeURIComponent(query)}`, { signal, timeoutMs: 12000 })

export const reverseGeocode = (lat, lng, signal) =>
  api.get(`/geocode/reverse?lat=${lat.toFixed(7)}&lng=${lng.toFixed(7)}`, { signal, timeoutMs: 12000 })

export const fetchAddresses = (signal) => api.get('/addresses', { signal })
export const createAddress = (data) => api.post('/addresses', data)
export const updateAddress = (id, data) => api.put(`/addresses/${id}`, data)
export const setDefaultAddress = (id) => api.patch(`/addresses/${id}/default`)
export const deleteAddress = (id) => api.delete(`/addresses/${id}`)
