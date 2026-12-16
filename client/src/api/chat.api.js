import { api } from './client.js'

export const fetchConversations = (signal) => api.get('/conversations', { signal })
export const fetchUnreadCount = (signal) => api.get('/conversations/unread-count', { signal })
export const startConversation = (data) => api.post('/conversations', data)
export const fetchConversation = (id, before, signal) =>
  api.get(`/conversations/${encodeURIComponent(id)}${before ? `?before=${before}` : ''}`, { signal })
// clientRef: the same reference on a retry, so the server stores the message once
export const sendMessage = (id, body, clientRef) => api.post(`/conversations/${encodeURIComponent(id)}/messages`, { body, clientRef })
export const markConversationRead = (id, lastMessageId) => api.post(`/conversations/${encodeURIComponent(id)}/read`, { lastMessageId })
