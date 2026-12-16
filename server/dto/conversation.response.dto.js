// Response DTOs: conversations and messages.
// Turn database rows into the JSON the API sends: camelCase names, and only what the
// viewer may see. Services never return raw rows.
// Conversations as the viewer sees them: "other" is the business (for a customer)
// or the customer (for a business).
import { logoUrl } from './business.response.dto.js';

export class ConversationDto {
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
    return { ...ConversationDto.base(r), otherLastReadMessageId: r.their_last_read_id ?? null };
  }

  static fromListRow(r, viewerId) {
    return {
      ...ConversationDto.base(r),
      lastMessage: r.last_id
        ? { id: r.last_id, body: r.last_body, createdAt: r.last_at, mine: r.last_sender_id === viewerId, automated: r.last_sender_type === 'automated' }
        : null,
      unread: r.unread,
    };
  }

  // automated: sent by OnCall on the business's behalf (its automatic reply), not written by a person
  static message(m) {
    return { id: m.id, senderId: m.sender_id, body: m.body, createdAt: m.created_at, automated: m.sender_type === 'automated' };
  }
}
