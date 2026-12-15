// Conversations as the viewer sees them: "other" is the business (for a customer)
// or the customer (for a business).
import { logoUrl } from './Business.js';

export class Conversation {
  static base(r) {
    return {
      id: r.id,
      requestId: r.request_id,
      requestTitle: r.request_title ?? null,
      other: {
        id: r.other_id,
        name: r.other_name,
        kind: r.other_kind,
        isSample: r.other_is_sample,
        logoUrl: r.other_kind === 'business' ? logoUrl(r.other_id, r.other_logo_updated_at) : null,
      },
      createdAt: r.created_at,
      lastMessageAt: r.last_message_at,
    };
  }

  static fromRow(r) {
    return { ...Conversation.base(r), otherLastReadMessageId: r.their_last_read_id ?? null };
  }

  static fromListRow(r, viewerId) {
    return {
      ...Conversation.base(r),
      lastMessage: r.last_id
        ? { id: r.last_id, body: r.last_body, createdAt: r.last_at, mine: r.last_sender_id === viewerId }
        : null,
      unread: r.unread,
    };
  }

  static message(m) {
    return { id: m.id, senderId: m.sender_id, body: m.body, createdAt: m.created_at };
  }
}
