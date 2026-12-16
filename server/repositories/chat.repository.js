// Conversations between a customer and a business, their messages and read status.
// Membership in conversation_participants is the permission to read and write.
import { query } from '../config/database.js';

// The other person in each conversation, as the viewer should see them:
// a customer sees the business; a business sees the customer.
const OTHER_PARTY = `
  CASE WHEN c.customer_id = $1 THEN pp.display_name ELSE cu.full_name END AS other_name,
  CASE WHEN c.customer_id = $1 THEN c.provider_id ELSE c.customer_id END AS other_id,
  CASE WHEN c.customer_id = $1 THEN 'business' ELSE 'customer' END AS other_kind,
  CASE WHEN c.customer_id = $1 THEN pp.logo_updated_at END AS other_logo_updated_at,
  CASE WHEN c.customer_id = $1 THEN pu.is_sample ELSE cu.is_sample END AS other_is_sample`;

const CONVERSATION = `
  SELECT c.id, c.customer_id, c.provider_id, c.request_id, c.created_at, c.last_message_at,
         sr.title AS request_title,
         ${OTHER_PARTY},
         me.last_read_message_id AS my_last_read_id,
         them.last_read_message_id AS their_last_read_id
    FROM conversations c
    JOIN conversation_participants me ON me.conversation_id = c.id AND me.user_id = $1
    LEFT JOIN conversation_participants them ON them.conversation_id = c.id AND them.user_id <> $1
    JOIN users cu ON cu.id = c.customer_id
    JOIN users pu ON pu.id = c.provider_id
    JOIN provider_profiles pp ON pp.user_id = c.provider_id
    LEFT JOIN service_requests sr ON sr.id = c.request_id`;

// The list shows each conversation's last message. A business does not see its own automatic
// reply there, so the customer's message stays visible in its list.
export async function listForUser(userId) {
  const { rows } = await query(
    `SELECT x.*, lm.id AS last_id, lm.body AS last_body, lm.sender_id AS last_sender_id, lm.created_at AS last_at,
            lm.sender_type AS last_sender_type,
            (SELECT count(*)::int FROM messages m
              WHERE m.conversation_id = x.id AND m.sender_id <> $1 AND m.id > COALESCE(x.my_last_read_id, 0)) AS unread
       FROM (${CONVERSATION}) x
       LEFT JOIN LATERAL (SELECT m.id, m.body, m.sender_id, m.created_at, m.sender_type FROM messages m
                           WHERE m.conversation_id = x.id AND NOT (m.sender_type = 'automated' AND m.sender_id = $1)
                           ORDER BY m.id DESC LIMIT 1) lm ON TRUE
      ORDER BY COALESCE(x.last_message_at, x.created_at) DESC
      LIMIT 200`,
    [userId],
  );
  return rows;
}

export async function findForUser(userId, conversationId) {
  const { rows } = await query(`${CONVERSATION} WHERE c.id = $2`, [userId, conversationId]);
  return rows[0] ?? null;
}

export async function unreadTotal(userId) {
  const { rows } = await query(
    `SELECT COALESCE(sum((SELECT count(*) FROM messages m
                           WHERE m.conversation_id = p.conversation_id AND m.sender_id <> $1
                             AND m.id > COALESCE(p.last_read_message_id, 0))), 0)::int AS n
       FROM conversation_participants p WHERE p.user_id = $1`,
    [userId],
  );
  return rows[0].n;
}

// Newest messages first from the database, returned oldest-first for display
export async function listMessages(conversationId, { before, limit = 50 } = {}) {
  const { rows } = await query(
    `SELECT id, sender_id, sender_type, body, created_at FROM messages
      WHERE conversation_id = $1 ${before ? 'AND id < $3' : ''}
      ORDER BY id DESC LIMIT $2`,
    before ? [conversationId, limit + 1, before] : [conversationId, limit + 1],
  );
  const hasMore = rows.length > limit;
  return { messages: rows.slice(0, limit).reverse(), hasMore };
}

// One conversation per customer + business (+ request, when it is about one); reused if it exists
export async function findOrCreate(client, { customerId, providerId, requestId }) {
  const { rows } = await client.query(
    `INSERT INTO conversations (customer_id, provider_id, request_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (customer_id, provider_id, request_id) DO UPDATE SET customer_id = EXCLUDED.customer_id
     RETURNING id`,
    [customerId, providerId, requestId ?? null],
  );
  const id = rows[0].id;
  await client.query(
    `INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2), ($1, $3)
     ON CONFLICT DO NOTHING`,
    [id, customerId, providerId],
  );
  return id;
}

// A message written by a person. Sent again with the same clientRef (a retry or a double
// click), it is stored once: the existing message comes back with duplicate = true.
export async function insertMessage(client, conversationId, senderId, body, clientRef = null) {
  const { rows } = await client.query(
    `INSERT INTO messages (conversation_id, sender_id, body, client_ref) VALUES ($1, $2, $3, $4)
     ON CONFLICT (conversation_id, sender_id, client_ref) WHERE client_ref IS NOT NULL DO NOTHING
     RETURNING id, sender_id, sender_type, body, created_at`,
    [conversationId, senderId, body, clientRef],
  );
  if (!rows.length) {
    const existing = await client.query(
      `SELECT id, sender_id, sender_type, body, created_at FROM messages
        WHERE conversation_id = $1 AND sender_id = $2 AND client_ref = $3`,
      [conversationId, senderId, clientRef],
    );
    return { message: existing.rows[0], duplicate: true };
  }
  const message = rows[0];
  await client.query('UPDATE conversations SET last_message_at = $2 WHERE id = $1', [conversationId, message.created_at]);
  // The sender has obviously read everything up to their own message
  await client.query(
    'UPDATE conversation_participants SET last_read_message_id = $3 WHERE conversation_id = $1 AND user_id = $2',
    [conversationId, senderId, message.id],
  );
  return { message, duplicate: false };
}

// True when this is the first message of the conversation (nothing was written before it)
// True while the business has written nothing in this conversation (no reply, no automatic reply)
export async function businessHasNotAnswered(client, conversationId, providerId) {
  const { rows } = await client.query('SELECT 1 FROM messages WHERE conversation_id = $1 AND sender_id = $2 LIMIT 1', [conversationId, providerId]);
  return rows.length === 0;
}

export async function autoReplySettings(client, providerId) {
  const { rows } = await client.query(
    'SELECT display_name, auto_reply_enabled, auto_reply_message FROM provider_profiles WHERE user_id = $1',
    [providerId],
  );
  return rows[0] ?? null;
}

// The business's automatic reply: at most one per conversation (unique index), and it does not
// mark anything as read for the business, which still has the customer's message to read.
export async function insertAutoReply(client, conversationId, providerId, body) {
  const { rows } = await client.query(
    `INSERT INTO messages (conversation_id, sender_id, sender_type, body) VALUES ($1, $2, 'automated', $3)
     ON CONFLICT (conversation_id) WHERE sender_type = 'automated' DO NOTHING
     RETURNING id, sender_id, sender_type, body, created_at`,
    [conversationId, providerId, body],
  );
  if (!rows.length) return null;
  await client.query('UPDATE conversations SET last_message_at = $2 WHERE id = $1', [conversationId, rows[0].created_at]);
  return rows[0];
}

// Only ever moves forward, and only to a message of this conversation
export async function markRead(userId, conversationId, upToId) {
  const { rows } = await query(
    `UPDATE conversation_participants p
        SET last_read_message_id = m.id
       FROM (SELECT max(id) AS id FROM messages WHERE conversation_id = $2 AND ($3::bigint IS NULL OR id <= $3)) m
      WHERE p.conversation_id = $2 AND p.user_id = $1
        AND m.id IS NOT NULL AND m.id > COALESCE(p.last_read_message_id, 0)
      RETURNING p.last_read_message_id`,
    [userId, conversationId, upToId ?? null],
  );
  return rows[0]?.last_read_message_id ?? null;
}

// Who may a customer write to: a verified business, or one their own request was sent to
export async function canCustomerContact(customerId, providerId, requestId) {
  const { rows } = await query(
    `SELECT EXISTS (
       SELECT 1 FROM provider_profiles pp JOIN users u ON u.id = pp.user_id
        WHERE pp.user_id = $2 AND u.is_active
          AND ($3::bigint IS NULL AND pp.verification_status = 'verified'
               OR $3::bigint IS NOT NULL AND EXISTS (
                    SELECT 1 FROM request_recipients rr JOIN service_requests sr ON sr.id = rr.request_id
                     WHERE rr.request_id = $3 AND rr.provider_id = $2 AND sr.customer_id = $1))
     ) AS ok`,
    [customerId, providerId, requestId ?? null],
  );
  return rows[0].ok;
}

// A business may start a conversation only about a request that was sent to it
export async function requestSentToProvider(providerId, requestId) {
  const { rows } = await query(
    `SELECT sr.customer_id FROM request_recipients rr JOIN service_requests sr ON sr.id = rr.request_id
      WHERE rr.request_id = $1 AND rr.provider_id = $2`,
    [requestId, providerId],
  );
  return rows[0]?.customer_id ?? null;
}
