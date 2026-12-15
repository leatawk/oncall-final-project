import { api } from './client.js'

export const createRequest = (data) => api.post('/requests', data)
export const fetchMyRequests = (signal) => api.get('/requests', { signal })
export const fetchRequest = (id, signal) => api.get(`/requests/${encodeURIComponent(id)}`, { signal })

// A quotation becomes a booking; a booking is completed or cancelled; a completed one is reviewed
export const acceptQuotation = (requestId, quotationId) =>
  api.post(`/requests/${encodeURIComponent(requestId)}/quotations/${encodeURIComponent(quotationId)}/accept`)
export const completeBooking = (bookingId) => api.post(`/bookings/${encodeURIComponent(bookingId)}/complete`)
export const cancelBooking = (bookingId, reason) => api.post(`/bookings/${encodeURIComponent(bookingId)}/cancel`, { reason })
export const reviewBooking = (bookingId, rating, comment) => api.post(`/bookings/${encodeURIComponent(bookingId)}/review`, { rating, comment })
