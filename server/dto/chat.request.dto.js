// Request DTOs: conversations and messages.
// Each function lists exactly the fields a client may send and checks them. Only those
// fields, cleaned, reach the controllers (as req.valid); anything else in the request is dropped.
import { createChecker } from '../utils/validate.js';

export function startConversationDto(input) {
  const c = createChecker(input);
  c.number('providerId', { min: 1, integer: true });
  c.number('requestId', { min: 1, integer: true });
  return c;
}

export function messageDto(input) {
  const c = createChecker(input);
  c.string('body', { required: true, min: 1, max: 4000, message: 'Write a message first.' });
  // Sent with every message so a retry is stored once (see chat.repository insertMessage)
  c.string('clientRef', { pattern: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, message: 'Invalid message reference.' });
  return c;
}

export function readDto(input) {
  const c = createChecker(input);
  c.number('lastMessageId', { min: 1, integer: true });
  return c;
}

export function messagesQueryDto(input) {
  const c = createChecker(input);
  c.number('before', { min: 1, integer: true });
  return c;
}
