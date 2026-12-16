// Messages between customers and businesses. Everything is stored in PostgreSQL;
// live delivery uses the events stream (realtime.service.js).
import { withTransaction } from '../config/database.js';
import * as chat from '../repositories/chat.repository.js';
import * as realtime from './realtime.service.js';
import { ConversationDto } from '../dto/conversation.response.dto.js';
import { HttpError } from '../utils/httpError.js';

const NOT_FOUND = 'Conversation not found.';

export async function list(userId) {
  return (await chat.listForUser(userId)).map((r) => ConversationDto.fromListRow(r, userId));
}

export async function unreadCount(userId) {
  return chat.unreadTotal(userId);
}

// Customer: write to a business (from its profile, or about one of their requests).
// Business: write to a customer about a request that was sent to it.
export async function start(user, { providerId, requestId }) {
  let customerId;
  if (user.role === 'customer') {
    if (!providerId) throw new HttpError(400, 'Choose the business to write to.');
    if (!(await chat.canCustomerContact(user.id, providerId, requestId))) {
      throw new HttpError(404, 'This business is not available for messages.');
    }
    customerId = user.id;
  } else if (user.role === 'provider') {
    if (!requestId) throw new HttpError(400, 'Open the request you want to write about.');
    customerId = await chat.requestSentToProvider(user.id, requestId);
    if (!customerId) throw new HttpError(404, 'Request not found.');
    providerId = user.id;
  } else {
    throw new HttpError(403, 'Your account type cannot send messages.');
  }
  const id = await withTransaction((client) => chat.findOrCreate(client, { customerId, providerId, requestId }));
  return get(user.id, id);
}

export async function get(userId, conversationId, { before } = {}) {
  const row = await chat.findForUser(userId, conversationId);
  if (!row) throw new HttpError(404, NOT_FOUND); // not a participant: same answer as "does not exist"
  const { messages, hasMore } = await chat.listMessages(conversationId, { before });
  return { conversation: ConversationDto.fromRow(row, userId), messages: messages.map(ConversationDto.message), hasMore };
}

export async function send(userId, conversationId, body) {
  const row = await chat.findForUser(userId, conversationId);
  if (!row) throw new HttpError(404, NOT_FOUND);
  const message = ConversationDto.message(
    await withTransaction((client) => chat.insertMessage(client, conversationId, userId, body)),
  );
  const otherId = row.customer_id === userId ? row.provider_id : row.customer_id;
  realtime.publish([otherId, userId], 'message', { conversationId, message });
  return message;
}

export async function markRead(userId, conversationId, upToId) {
  const row = await chat.findForUser(userId, conversationId);
  if (!row) throw new HttpError(404, NOT_FOUND);
  const lastReadId = await chat.markRead(userId, conversationId, upToId);
  if (lastReadId) {
    const otherId = row.customer_id === userId ? row.provider_id : row.customer_id;
    realtime.publish([otherId, userId], 'read', { conversationId, readerId: userId, lastReadMessageId: lastReadId });
  }
  return { lastReadMessageId: lastReadId };
}
