-- =====================================================================
-- OnCall — Migration 005: customers can review any business
--
-- Until now a review needed a completed booking. Now any logged-in
-- customer can review a listed business, once, and edit or delete it.
-- Changes to the EXISTING reviews table only (no new table):
--  * booking_id becomes optional (a review written from the business
--    profile has no booking);
--  * subcategory_id: the service the review is about (optional);
--  * updated_at: set when the customer edits the review;
--  * is_sample: copied from the reviewer, so sample data stays apart;
--  * one review per customer and business (sample reviews excepted).
-- Ratings keep coming from refresh_provider_rating() (migration 004),
-- which runs after every insert, edit and delete.
-- =====================================================================

ALTER TABLE reviews ALTER COLUMN booking_id DROP NOT NULL;
ALTER TABLE reviews
  ADD COLUMN IF NOT EXISTS subcategory_id BIGINT REFERENCES service_subcategories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_sample      BOOLEAN NOT NULL DEFAULT FALSE;

-- Existing reviews: the service comes from the booking's request
UPDATE reviews r
   SET subcategory_id = sr.subcategory_id
  FROM bookings b JOIN service_requests sr ON sr.id = b.request_id
 WHERE b.id = r.booking_id AND r.subcategory_id IS NULL;

UPDATE reviews r SET is_sample = u.is_sample FROM users u WHERE u.id = r.reviewer_id;

-- New reviews: mark sample ones, and take the service from the booking when there is one
CREATE OR REPLACE FUNCTION reviews_fill_in() RETURNS trigger AS $$
BEGIN
  NEW.is_sample := COALESCE((SELECT is_sample FROM users WHERE id = NEW.reviewer_id), FALSE);
  IF NEW.subcategory_id IS NULL AND NEW.booking_id IS NOT NULL THEN
    SELECT sr.subcategory_id INTO NEW.subcategory_id
      FROM bookings b JOIN service_requests sr ON sr.id = b.request_id
     WHERE b.id = NEW.booking_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reviews_fill_in
  BEFORE INSERT ON reviews
  FOR EACH ROW EXECUTE FUNCTION reviews_fill_in();

-- One review per customer and business. If a customer already has more than one
-- (possible only with several completed bookings), the newest one is kept.
DELETE FROM reviews r
 USING reviews newer
 WHERE NOT r.is_sample AND NOT newer.is_sample
   AND r.reviewer_id = newer.reviewer_id AND r.provider_id = newer.provider_id
   AND (r.created_at, r.id) < (newer.created_at, newer.id);

CREATE UNIQUE INDEX IF NOT EXISTS reviews_one_per_customer_idx
  ON reviews (reviewer_id, provider_id) WHERE NOT is_sample;

CREATE INDEX IF NOT EXISTS reviews_subcategory_idx ON reviews (subcategory_id) WHERE NOT is_hidden;
