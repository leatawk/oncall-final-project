// Messages between customers and businesses. Everything is stored in PostgreSQL;
// live delivery uses the events stream (realtime.service.js).
import { withTransaction } from '../config/database.js';
import * as chat from '../repositories/chat.repository.js';
import * as realtime from './realtime.service.js';
import { ConversationDto } from '../dto/conversation.response.dto.js';
import { HttpError } from '../utils/httpError.js';
import { autoReplyText } from '../utils/autoReply.js';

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

// Saves the message. When a customer writes and the business has not answered anything yet in this
// conversation (a new conversation, or an older one where the business never replied), the business's
// automatic reply (if it is on) is saved right after it, in the same transaction. At most once per
// conversation: the unique index messages_one_auto_reply_idx guarantees it.
// A retry with the same clientRef stores nothing new and returns the message already saved.
export async function send(userId, conversationId, body, clientRef = null) {
  const row = await chat.findForUser(userId, conversationId);
  if (!row) throw new HttpError(404, NOT_FOUND);
  const saved = await withTransaction(async (client) => {
    const { message, duplicate } = await chat.insertMessage(client, conversationId, userId, body, clientRef);
    if (duplicate) return { message, autoReply: null, duplicate };
    let autoReply = null;
    if (userId === row.customer_id && (await chat.businessHasNotAnswered(client, conversationId, row.provider_id))) {
      const settings = await chat.autoReplySettings(client, row.provider_id);
      if (settings?.auto_reply_enabled) {
        autoReply = await chat.insertAutoReply(client, conversationId, row.provider_id,
          autoReplyText(settings.auto_reply_message, settings.display_name));
      }
    }
    return { message, autoReply, duplicate };
  });
  const message = ConversationDto.message(saved.message);
  const autoReply = saved.autoReply ? ConversationDto.message(saved.autoReply) : null;
  if (!saved.duplicate) {
    const otherId = row.customer_id === userId ? row.provider_id : row.customer_id;
    realtime.publish([otherId, userId], 'message', { conversationId, message });
    if (autoReply) realtime.publish([otherId, userId], 'message', { conversationId, message: autoReply });
  }
  return { message, autoReply, duplicate: saved.duplicate };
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
