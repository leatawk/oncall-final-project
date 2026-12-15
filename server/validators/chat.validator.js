import { createChecker } from '../utils/validate.js';

export function startConversationValidator(input) {
  const c = createChecker(input);
  c.number('providerId', { min: 1, integer: true });
  c.number('requestId', { min: 1, integer: true });
  return c;
}

export function messageValidator(input) {
  const c = createChecker(input);
  c.string('body', { required: true, min: 1, max: 4000, message: 'Write a message first.' });
  return c;
}

export function readValidator(input) {
  const c = createChecker(input);
  c.number('lastMessageId', { min: 1, integer: true });
  return c;
}

export function messagesQueryValidator(input) {
  const c = createChecker(input);
  c.number('before', { min: 1, integer: true });
  return c;
}
