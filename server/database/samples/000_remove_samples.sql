-- =====================================================================
-- OnCall — remove every development sample account and everything linked to it.
-- Run alone with:  npm run db:samples:remove
-- (npm run db:samples also runs this first, so samples are always rebuilt fresh.)
-- Real accounts are never touched: everything is filtered by users.is_sample.
-- =====================================================================

CREATE TEMP TABLE sample_user_ids ON COMMIT DROP AS
  SELECT id FROM users WHERE is_sample;

-- Bookings use ON DELETE RESTRICT, so remove them (and what hangs off them) first.
DELETE FROM reviews  WHERE booking_id IN (SELECT id FROM bookings WHERE customer_id IN (SELECT id FROM sample_user_ids) OR provider_id IN (SELECT id FROM sample_user_ids));
DELETE FROM payments WHERE booking_id IN (SELECT id FROM bookings WHERE customer_id IN (SELECT id FROM sample_user_ids) OR provider_id IN (SELECT id FROM sample_user_ids));
DELETE FROM bookings WHERE customer_id IN (SELECT id FROM sample_user_ids) OR provider_id IN (SELECT id FROM sample_user_ids);

-- Requests made by sample customers (cascades to their quotations, recipients, images)
DELETE FROM service_requests WHERE customer_id IN (SELECT id FROM sample_user_ids);

-- Finally the accounts (cascades to profiles, services, areas, availability, addresses)
DELETE FROM users WHERE id IN (SELECT id FROM sample_user_ids);
