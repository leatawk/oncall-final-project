-- =====================================================================
-- OnCall — Migration 004: business listings, reviews you can trust, chat
--
-- Adds to EXISTING tables only (no duplicate tables):
--  * provider_profiles: the category the business belongs to, public contact
--    details, a logo, and the reason given when an administrator rejects or
--    suspends a listing. display_name stays the business name; bio stays the
--    description; provider_availability stays the opening hours.
--  * reviews: administrator moderation (hide / show again).
--  * A trigger that recalculates every provider's rating from the visible
--    reviews whenever a review is added, changed, hidden or deleted.
--  * Indexes for the conversation lists (conversations, messages and
--    conversation_participants already exist since migration 001).
--
-- Runs through:  npm run db:migrate   (wrapped in a transaction by the runner)
-- =====================================================================

-- 1. Business listing details ------------------------------------------------
ALTER TABLE provider_profiles
  ADD COLUMN category_id     BIGINT REFERENCES service_categories(id) ON DELETE SET NULL,
  ADD COLUMN business_phone  TEXT CHECK (business_phone ~ '^\+?[0-9 ]{7,20}$'),
  ADD COLUMN whatsapp        TEXT CHECK (whatsapp ~ '^\+?[0-9 ]{7,20}$'),
  ADD COLUMN contact_email   TEXT CHECK (char_length(contact_email) <= 254 AND contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'),
  ADD COLUMN website         TEXT CHECK (char_length(website) <= 300 AND website ~* '^https?://[^[:space:]]+$'),
  ADD COLUMN logo            BYTEA CHECK (octet_length(logo) <= 524288),
  ADD COLUMN logo_mime       TEXT CHECK (logo_mime IN ('image/jpeg', 'image/png', 'image/webp')),
  ADD COLUMN logo_updated_at TIMESTAMPTZ,
  ADD COLUMN status_reason   TEXT CHECK (char_length(status_reason) <= 500),
  ADD CONSTRAINT provider_profiles_logo_pair CHECK ((logo IS NULL) = (logo_mime IS NULL));

CREATE INDEX provider_profiles_category_idx ON provider_profiles (category_id);

-- Existing providers: their category is the one of their first service
UPDATE provider_profiles pp
   SET category_id = first_service.category_id
  FROM (SELECT DISTINCT ON (ps.provider_id) ps.provider_id, ss.category_id
          FROM provider_services ps
          JOIN service_subcategories ss ON ss.id = ps.subcategory_id
         ORDER BY ps.provider_id, ps.id) first_service
 WHERE first_service.provider_id = pp.user_id
   AND pp.category_id IS NULL;

-- 2. Review moderation -------------------------------------------------------
ALTER TABLE reviews
  ADD COLUMN is_hidden     BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN hidden_reason TEXT CHECK (char_length(hidden_reason) <= 500),
  ADD COLUMN hidden_by     BIGINT REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN hidden_at     TIMESTAMPTZ;

-- 3. Ratings are always calculated from the reviews themselves ---------------
CREATE OR REPLACE FUNCTION refresh_provider_rating(p_provider BIGINT) RETURNS void AS $$
  UPDATE provider_profiles pp
     SET rating_avg   = COALESCE(r.avg_rating, 0),
         rating_count = r.cnt
    FROM (SELECT round(avg(rating)::numeric, 2) AS avg_rating, count(*)::int AS cnt
            FROM reviews
           WHERE provider_id = p_provider AND NOT is_hidden) r
   WHERE pp.user_id = p_provider;
$$ LANGUAGE sql;

CREATE OR REPLACE FUNCTION reviews_refresh_rating() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM refresh_provider_rating(OLD.provider_id);
  ELSE
    PERFORM refresh_provider_rating(NEW.provider_id);
    IF TG_OP = 'UPDATE' AND OLD.provider_id <> NEW.provider_id THEN
      PERFORM refresh_provider_rating(OLD.provider_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reviews_refresh_rating
  AFTER INSERT OR UPDATE OR DELETE ON reviews
  FOR EACH ROW EXECUTE FUNCTION reviews_refresh_rating();

-- Recalculate everyone once now
SELECT refresh_provider_rating(user_id) FROM provider_profiles;

-- 4. Conversation lists ------------------------------------------------------
CREATE INDEX conversations_customer_recent_idx ON conversations (customer_id, last_message_at DESC NULLS LAST);
CREATE INDEX conversations_provider_recent_idx ON conversations (provider_id, last_message_at DESC NULLS LAST);
