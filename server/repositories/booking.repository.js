// Quotations, bookings and reviews. Every query names the user it acts for
// (customer_id or provider_id), so nobody can reach another person's records.
import { query } from '../config/database.js';

// ---------- Provider side: requests sent to this provider ----------

// Which tab a request belongs to for this provider
const BUCKET = `
  CASE
    WHEN b.id IS NOT NULL AND b.provider_id = $1 AND b.status = 'completed' THEN 'done'
    WHEN b.id IS NOT NULL AND b.provider_id = $1 AND b.status IN ('confirmed', 'in_progress') THEN 'booked'
    WHEN rr.status = 'declined' OR (b.id IS NOT NULL AND b.provider_id <> $1)
      OR sr.status IN ('cancelled', 'expired') OR (b.id IS NOT NULL AND b.status IN ('cancelled', 'no_show')) THEN 'closed'
    WHEN q.status = 'pending' THEN 'quoted'
    ELSE 'new'
  END`;

const PROVIDER_REQUEST = `
  SELECT sr.id, sr.title, sr.description, sr.status AS request_status, sr.created_at,
         sr.preferred_start, sr.preferred_end, sr.is_flexible, sr.budget_max, sr.currency,
         sr.location_label, sr.location_address, ST_Y(sr.location::geometry) AS lat, ST_X(sr.location::geometry) AS lng,
         sr.customer_id, cu.full_name AS customer_full_name, cu.is_sample AS customer_is_sample,
         ss.name AS service_name, ss.slug AS service_slug,
         rr.status AS my_status, rr.distance_m, rr.sent_at,
         q.id AS quote_id, q.price AS quote_price, q.currency AS quote_currency, q.proposed_start AS quote_start,
         q.proposed_end AS quote_end, q.message AS quote_message, q.status AS quote_status,
         b.id AS booking_id, b.status AS booking_status, b.scheduled_start, b.scheduled_end, b.agreed_price,
         b.completed_at, b.cancellation_reason, (b.provider_id = $1) AS booking_is_mine,
         (SELECT r.rating FROM reviews r WHERE r.reviewer_id = b.customer_id AND r.provider_id = b.provider_id AND b.provider_id = $1 AND NOT r.is_hidden AND NOT r.is_sample) AS review_rating,
         (SELECT c.id FROM conversations c
           WHERE c.customer_id = sr.customer_id AND c.provider_id = $1 AND c.request_id = sr.id) AS conversation_id,
         ${BUCKET} AS bucket
    FROM request_recipients rr
    JOIN service_requests sr ON sr.id = rr.request_id
    JOIN users cu ON cu.id = sr.customer_id
    JOIN service_subcategories ss ON ss.id = sr.subcategory_id
    LEFT JOIN LATERAL (SELECT * FROM quotations q WHERE q.request_id = sr.id AND q.provider_id = $1
                        ORDER BY q.created_at DESC LIMIT 1) q ON TRUE
    LEFT JOIN bookings b ON b.request_id = sr.id
   WHERE rr.provider_id = $1`;

export async function listForProvider(providerId, bucket) {
  const { rows } = await query(
    `SELECT * FROM (${PROVIDER_REQUEST}) x ${bucket ? 'WHERE x.bucket = $2' : ''}
      ORDER BY x.sent_at DESC LIMIT 100`,
    bucket ? [providerId, bucket] : [providerId],
  );
  return rows;
}

export async function countBuckets(providerId) {
  const { rows } = await query(
    `SELECT bucket, count(*)::int AS n FROM (${PROVIDER_REQUEST}) x GROUP BY bucket`,
    [providerId],
  );
  return Object.fromEntries(rows.map((r) => [r.bucket, r.n]));
}

export async function findForProvider(providerId, requestId) {
  const { rows } = await query(`${PROVIDER_REQUEST} AND sr.id = $2`, [providerId, requestId]);
  return rows[0] ?? null;
}

export async function markViewed(providerId, requestId) {
  await query(
    `UPDATE request_recipients SET status = 'viewed' WHERE request_id = $1 AND provider_id = $2 AND status = 'sent'`,
    [requestId, providerId],
  );
}

export async function lockRequestForProvider(client, providerId, requestId) {
  const { rows } = await client.query(
    `SELECT sr.id, sr.customer_id, sr.status, sr.title, rr.status AS my_status
       FROM service_requests sr
       JOIN request_recipients rr ON rr.request_id = sr.id AND rr.provider_id = $1
      WHERE sr.id = $2
        FOR UPDATE OF sr`,
    [providerId, requestId],
  );
  return rows[0] ?? null;
}

export async function withdrawPendingQuotes(client, providerId, requestId) {
  await client.query(
    `UPDATE quotations SET status = 'withdrawn' WHERE request_id = $1 AND provider_id = $2 AND status = 'pending'`,
    [requestId, providerId],
  );
}

export async function insertQuotation(client, providerId, requestId, q) {
  const { rows } = await client.query(
    `INSERT INTO quotations (request_id, provider_id, price, currency, proposed_start, proposed_end, message, valid_until)
     VALUES ($1, $2, $3, 'USD', $4, $5, $6, now() + interval '7 days') RETURNING id`,
    [requestId, providerId, q.price, q.start, q.end, q.message ?? null],
  );
  return rows[0].id;
}

export async function setRecipientStatus(client, providerId, requestId, status) {
  await client.query(
    `UPDATE request_recipients SET status = $3, responded_at = now() WHERE request_id = $1 AND provider_id = $2`,
    [requestId, providerId, status],
  );
}

export async function setRequestStatus(client, requestId, status, onlyFrom = null) {
  await client.query(
    `UPDATE service_requests SET status = $2 WHERE id = $1 ${onlyFrom ? 'AND status = ANY($3::text[])' : ''}`,
    onlyFrom ? [requestId, status, onlyFrom] : [requestId, status],
  );
}

// ---------- Customer side: accepting a quotation ----------

export async function lockRequestForCustomer(client, customerId, requestId) {
  const { rows } = await client.query(
    `SELECT id, status, location, location_label FROM service_requests WHERE id = $1 AND customer_id = $2 FOR UPDATE`,
    [requestId, customerId],
  );
  return rows[0] ?? null;
}

export async function lockPendingQuotation(client, requestId, quotationId) {
  const { rows } = await client.query(
    `SELECT q.*, pp.display_name FROM quotations q JOIN provider_profiles pp ON pp.user_id = q.provider_id
      WHERE q.id = $1 AND q.request_id = $2 AND q.status = 'pending'
        AND (q.valid_until IS NULL OR q.valid_until > now())
        FOR UPDATE OF q`,
    [quotationId, requestId],
  );
  return rows[0] ?? null;
}

export async function acceptQuotation(client, requestId, quotationId) {
  await client.query(`UPDATE quotations SET status = 'accepted' WHERE id = $1`, [quotationId]);
  const { rows } = await client.query(
    `UPDATE quotations SET status = 'rejected' WHERE request_id = $1 AND id <> $2 AND status = 'pending' RETURNING provider_id`,
    [requestId, quotationId],
  );
  return rows.map((r) => r.provider_id);
}

export async function insertBooking(client, request, quote, customerId) {
  const { rows } = await client.query(
    `INSERT INTO bookings (request_id, quotation_id, customer_id, provider_id, scheduled_start, scheduled_end,
                           location, location_label, agreed_price, currency, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'confirmed') RETURNING id`,
    [request.id, quote.id, customerId, quote.provider_id, quote.proposed_start, quote.proposed_end,
      request.location, request.location_label, quote.price, quote.currency],
  );
  return rows[0].id;
}

export async function insertEvent(client, bookingId, actorId, type, fromStatus, toStatus, note = null) {
  await client.query(
    `INSERT INTO booking_events (booking_id, actor_id, event_type, from_status, to_status, note)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [bookingId, actorId, type, fromStatus, toStatus, note],
  );
}

// ---------- Bookings: either side ----------

export async function lockBookingForParticipant(client, bookingId, userId) {
  const { rows } = await client.query(
    `SELECT b.*, sr.title, pp.display_name
       FROM bookings b JOIN service_requests sr ON sr.id = b.request_id
       JOIN provider_profiles pp ON pp.user_id = b.provider_id
      WHERE b.id = $1 AND (b.customer_id = $2 OR b.provider_id = $2)
        FOR UPDATE OF b`,
    [bookingId, userId],
  );
  return rows[0] ?? null;
}

export async function completeBooking(client, bookingId) {
  await client.query(`UPDATE bookings SET status = 'completed', completed_at = now() WHERE id = $1`, [bookingId]);
}

export async function cancelBooking(client, bookingId, userId, reason) {
  await client.query(
    `UPDATE bookings SET status = 'cancelled', cancelled_at = now(), cancelled_by = $2, cancellation_reason = $3 WHERE id = $1`,
    [bookingId, userId, reason],
  );
}

// ---------- Reviews ----------

export async function insertReview(client, booking, rating, comment) {
  const { rows } = await client.query(
    `INSERT INTO reviews (booking_id, reviewer_id, provider_id, rating, comment)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [booking.id, booking.customer_id, booking.provider_id, rating, comment],
  );
  return rows[0].id;
}
