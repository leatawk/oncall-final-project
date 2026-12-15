-- =====================================================================
-- OnCall — Migration 001: initial schema
-- PostgreSQL 18 + PostGIS 3.7
--
-- Run through:  npm run db:migrate   (from the server folder)
-- The runner wraps this file in a transaction. Do NOT add BEGIN/COMMIT.
--
-- Conventions
--   * Primary keys: BIGINT GENERATED ALWAYS AS IDENTITY
--   * Status columns: TEXT + CHECK (easier to extend than ENUM types)
--   * Times: TIMESTAMPTZ (stored in UTC, displayed in Asia/Beirut)
--   * Coordinates: GEOGRAPHY(POINT, 4326) -> distances in metres
--   * Money: NUMERIC(12,2) + currency code ('USD' or 'LBP')
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS btree_gist;   -- needed for the booking overlap constraint

-- ---------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================================
-- 1. USERS AND PROFILES
-- =====================================================================
CREATE TABLE users (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email             TEXT        NOT NULL,
  password_hash     TEXT        NOT NULL,
  role              TEXT        NOT NULL CHECK (role IN ('customer', 'provider', 'admin')),
  full_name         TEXT        NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 120),
  phone             TEXT        CHECK (phone ~ '^\+?[0-9 ]{7,20}$'),
  avatar_path       TEXT,
  is_active         BOOLEAN     NOT NULL DEFAULT TRUE,
  last_login_at     TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_lower_uq ON users (lower(email));
CREATE TRIGGER users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE customer_profiles (
  user_id        BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  customer_type  TEXT NOT NULL DEFAULT 'individual'
                 CHECK (customer_type IN ('individual', 'business')),
  business_name  TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (customer_type = 'individual' OR business_name IS NOT NULL)
);

CREATE TABLE provider_profiles (
  user_id              BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  provider_type        TEXT NOT NULL DEFAULT 'individual'
                       CHECK (provider_type IN ('individual', 'business')),
  display_name         TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 120),
  bio                  TEXT CHECK (char_length(bio) <= 2000),
  years_experience     SMALLINT CHECK (years_experience BETWEEN 0 AND 70),
  base_location        GEOGRAPHY(POINT, 4326),
  base_city            TEXT,
  verification_status  TEXT NOT NULL DEFAULT 'pending'
                       CHECK (verification_status IN ('pending', 'verified', 'rejected', 'suspended')),
  verified_at          TIMESTAMPTZ,
  verified_by          BIGINT REFERENCES users(id) ON DELETE SET NULL,
  -- Cached aggregates, updated in the same transaction that inserts a review
  rating_avg           NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (rating_avg BETWEEN 0 AND 5),
  rating_count         INTEGER      NOT NULL DEFAULT 0 CHECK (rating_count >= 0),
  accepts_requests     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CHECK (verification_status <> 'verified' OR verified_at IS NOT NULL)
);
CREATE INDEX provider_profiles_base_location_gix ON provider_profiles USING GIST (base_location);
CREATE INDEX provider_profiles_status_idx ON provider_profiles (verification_status);
CREATE TRIGGER provider_profiles_updated_at BEFORE UPDATE ON provider_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE provider_documents (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider_id  BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE CASCADE,
  doc_type     TEXT   NOT NULL CHECK (doc_type IN ('id_card', 'license', 'certificate', 'other')),
  file_path    TEXT   NOT NULL,
  mime_type    TEXT   NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes   INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
  review_status TEXT  NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved', 'rejected')),
  uploaded_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX provider_documents_provider_idx ON provider_documents (provider_id);

-- =====================================================================
-- 2. SERVICE CATALOGUE (admin-managed, data-driven)
-- =====================================================================
CREATE TABLE service_categories (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug         TEXT    NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  name         TEXT    NOT NULL,
  description  TEXT,
  icon         TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE service_subcategories (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id  BIGINT  NOT NULL REFERENCES service_categories(id) ON DELETE RESTRICT,
  slug         TEXT    NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
  name         TEXT    NOT NULL,
  description  TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (category_id, slug)
);

CREATE TABLE provider_services (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider_id     BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE CASCADE,
  subcategory_id  BIGINT NOT NULL REFERENCES service_subcategories(id) ON DELETE RESTRICT,
  pricing_type    TEXT   NOT NULL DEFAULT 'quote' CHECK (pricing_type IN ('fixed', 'hourly', 'quote')),
  base_price      NUMERIC(12,2) CHECK (base_price >= 0),
  currency        CHAR(3) NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'LBP')),
  description     TEXT,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider_id, subcategory_id),
  CHECK (pricing_type = 'quote' OR base_price IS NOT NULL)
);
CREATE INDEX provider_services_subcategory_idx ON provider_services (subcategory_id) WHERE is_active;

-- =====================================================================
-- 3. FAMILIES / HOUSEHOLDS
-- =====================================================================
CREATE TABLE family_groups (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name           TEXT   NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  owner_user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX family_groups_owner_idx ON family_groups (owner_user_id);

-- A member may have an account (user_id) or be a dependant without one
-- (a child, an elderly parent). Bookings can be made FOR such members.
CREATE TABLE family_members (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  family_group_id  BIGINT NOT NULL REFERENCES family_groups(id) ON DELETE CASCADE,
  user_id          BIGINT REFERENCES users(id) ON DELETE SET NULL,
  display_name     TEXT   NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 80),
  relationship     TEXT,
  member_role      TEXT   NOT NULL DEFAULT 'member' CHECK (member_role IN ('owner', 'admin', 'member', 'dependant')),
  can_book         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (member_role <> 'dependant' OR user_id IS NULL),
  CHECK (member_role NOT IN ('owner', 'admin') OR user_id IS NOT NULL)
);
CREATE UNIQUE INDEX family_members_group_user_uq
  ON family_members (family_group_id, user_id) WHERE user_id IS NOT NULL;
CREATE INDEX family_members_user_idx ON family_members (user_id);

CREATE TABLE family_invitations (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  family_group_id  BIGINT NOT NULL REFERENCES family_groups(id) ON DELETE CASCADE,
  invited_by       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invitee_email    TEXT   NOT NULL,
  token_hash       TEXT   NOT NULL UNIQUE,
  status           TEXT   NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
  expires_at       TIMESTAMPTZ NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX family_invitations_pending_uq
  ON family_invitations (family_group_id, lower(invitee_email)) WHERE status = 'pending';

-- =====================================================================
-- 4. LOCATIONS
-- =====================================================================
-- Owned by a user; optionally shared with a household (family_group_id).
CREATE TABLE addresses (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id          BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_group_id  BIGINT REFERENCES family_groups(id) ON DELETE SET NULL,
  label            TEXT   NOT NULL CHECK (char_length(label) BETWEEN 1 AND 50),   -- "Home", "Grandma's flat"
  city             TEXT,
  area             TEXT,
  address_line     TEXT,
  building         TEXT,
  floor            TEXT,
  directions       TEXT CHECK (char_length(directions) <= 500),  -- Lebanese addresses rely on landmarks
  location         GEOGRAPHY(POINT, 4326) NOT NULL,
  location_source  TEXT NOT NULL DEFAULT 'manual' CHECK (location_source IN ('search', 'gps', 'manual')),
  is_default       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX addresses_location_gix ON addresses USING GIST (location);
CREATE INDEX addresses_user_idx ON addresses (user_id);
CREATE INDEX addresses_family_idx ON addresses (family_group_id) WHERE family_group_id IS NOT NULL;
CREATE UNIQUE INDEX addresses_one_default_per_user_uq ON addresses (user_id) WHERE is_default;
CREATE TRIGGER addresses_updated_at BEFORE UPDATE ON addresses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- A provider can serve several circular areas (centre + radius).
CREATE TABLE provider_service_areas (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider_id  BIGINT  NOT NULL REFERENCES provider_profiles(user_id) ON DELETE CASCADE,
  label        TEXT    NOT NULL,                       -- "Baabda & Hazmieh"
  center       GEOGRAPHY(POINT, 4326) NOT NULL,
  radius_m     INTEGER NOT NULL CHECK (radius_m BETWEEN 500 AND 100000),
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX provider_service_areas_center_gix ON provider_service_areas USING GIST (center);
CREATE INDEX provider_service_areas_provider_idx ON provider_service_areas (provider_id);

-- =====================================================================
-- 5. AVAILABILITY
-- =====================================================================
-- Weekly pattern interpreted in Asia/Beirut. 0 = Sunday ... 6 = Saturday.
CREATE TABLE provider_availability (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider_id  BIGINT   NOT NULL REFERENCES provider_profiles(user_id) ON DELETE CASCADE,
  weekday      SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time   TIME     NOT NULL,
  end_time     TIME     NOT NULL,
  CHECK (start_time < end_time)
);
CREATE INDEX provider_availability_provider_idx ON provider_availability (provider_id, weekday);

CREATE TABLE provider_time_off (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider_id  BIGINT    NOT NULL REFERENCES provider_profiles(user_id) ON DELETE CASCADE,
  period       TSTZRANGE NOT NULL CHECK (NOT isempty(period)),
  reason       TEXT,
  EXCLUDE USING gist (provider_id WITH =, period WITH &&)
);

-- =====================================================================
-- 6. MULTI-SERVICE COORDINATION ("projects")
-- =====================================================================
-- e.g. "Move into the Hazmieh apartment": cleaning + plumbing + electrical + moving
CREATE TABLE service_projects (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_group_id  BIGINT REFERENCES family_groups(id) ON DELETE SET NULL,
  title            TEXT   NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  address_id       BIGINT REFERENCES addresses(id) ON DELETE SET NULL,
  target_date      DATE,
  status           TEXT   NOT NULL DEFAULT 'planning'
                   CHECK (status IN ('planning', 'in_progress', 'completed', 'cancelled')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX service_projects_customer_idx ON service_projects (customer_id);
CREATE TRIGGER service_projects_updated_at BEFORE UPDATE ON service_projects
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================================
-- 7. SERVICE REQUESTS
-- =====================================================================
CREATE TABLE service_requests (
  id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id            BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_group_id        BIGINT REFERENCES family_groups(id) ON DELETE SET NULL,
  beneficiary_member_id  BIGINT REFERENCES family_members(id) ON DELETE SET NULL,  -- "for my mother"
  project_id             BIGINT REFERENCES service_projects(id) ON DELETE SET NULL,
  subcategory_id         BIGINT NOT NULL REFERENCES service_subcategories(id) ON DELETE RESTRICT,
  title                  TEXT   NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  description            TEXT   NOT NULL CHECK (char_length(description) BETWEEN 10 AND 4000),
  address_id             BIGINT REFERENCES addresses(id) ON DELETE SET NULL,
  -- Snapshot: the request keeps its location even if the address is edited later
  location               GEOGRAPHY(POINT, 4326) NOT NULL,
  location_label         TEXT,
  preferred_start        TIMESTAMPTZ,
  preferred_end          TIMESTAMPTZ,
  is_flexible            BOOLEAN NOT NULL DEFAULT FALSE,
  budget_max             NUMERIC(12,2) CHECK (budget_max >= 0),
  currency               CHAR(3) NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'LBP')),
  is_group_request       BOOLEAN NOT NULL DEFAULT FALSE,
  status                 TEXT NOT NULL DEFAULT 'open'
                         CHECK (status IN ('draft', 'open', 'quoted', 'booked', 'cancelled', 'expired')),
  expires_at             TIMESTAMPTZ,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (preferred_end IS NULL OR preferred_start IS NULL OR preferred_end > preferred_start)
);
CREATE INDEX service_requests_location_gix ON service_requests USING GIST (location);
CREATE INDEX service_requests_customer_idx ON service_requests (customer_id, created_at DESC);
CREATE INDEX service_requests_open_idx ON service_requests (subcategory_id) WHERE status IN ('open', 'quoted');
CREATE INDEX service_requests_project_idx ON service_requests (project_id) WHERE project_id IS NOT NULL;
CREATE TRIGGER service_requests_updated_at BEFORE UPDATE ON service_requests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Ordering inside a project: "cleaning after plumbing"
CREATE TABLE request_dependencies (
  request_id             BIGINT NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  depends_on_request_id  BIGINT NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  PRIMARY KEY (request_id, depends_on_request_id),
  CHECK (request_id <> depends_on_request_id)
);

CREATE TABLE request_images (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id   BIGINT  NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  file_path    TEXT    NOT NULL,
  mime_type    TEXT    NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes   INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
  uploaded_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX request_images_request_idx ON request_images (request_id);

-- Which providers a request was sent to (matching result)
CREATE TABLE request_recipients (
  request_id   BIGINT NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  provider_id  BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE CASCADE,
  distance_m   INTEGER CHECK (distance_m >= 0),     -- straight-line distance at send time
  status       TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'viewed', 'declined', 'quoted')),
  sent_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  PRIMARY KEY (request_id, provider_id)
);
CREATE INDEX request_recipients_provider_idx ON request_recipients (provider_id, status);

-- Group requests: people invited to join and share the cost
CREATE TABLE request_participants (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id     BIGINT NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  user_id        BIGINT REFERENCES users(id) ON DELETE CASCADE,
  invited_email  TEXT,
  invited_by     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status         TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'accepted', 'declined', 'removed')),
  share_percent  NUMERIC(5,2) CHECK (share_percent > 0 AND share_percent <= 100),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR invited_email IS NOT NULL)
);
CREATE UNIQUE INDEX request_participants_user_uq
  ON request_participants (request_id, user_id) WHERE user_id IS NOT NULL;

-- =====================================================================
-- 8. QUOTATIONS
-- =====================================================================
CREATE TABLE quotations (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id      BIGINT NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  provider_id     BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE CASCADE,
  price           NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  currency        CHAR(3) NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'LBP')),
  proposed_start  TIMESTAMPTZ NOT NULL,
  proposed_end    TIMESTAMPTZ NOT NULL,
  message         TEXT CHECK (char_length(message) <= 2000),
  status          TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'accepted', 'rejected', 'withdrawn', 'expired')),
  valid_until     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (proposed_end > proposed_start)
);
-- One live quotation per provider per request (a revision withdraws the old one)
CREATE UNIQUE INDEX quotations_one_pending_uq ON quotations (request_id, provider_id) WHERE status = 'pending';
-- A request can only ever have one accepted quotation
CREATE UNIQUE INDEX quotations_one_accepted_uq ON quotations (request_id) WHERE status = 'accepted';
CREATE INDEX quotations_provider_idx ON quotations (provider_id, created_at DESC);
CREATE TRIGGER quotations_updated_at BEFORE UPDATE ON quotations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================================
-- 9. BOOKINGS
-- =====================================================================
CREATE TABLE bookings (
  id                   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id           BIGINT NOT NULL UNIQUE REFERENCES service_requests(id) ON DELETE RESTRICT,
  quotation_id         BIGINT NOT NULL UNIQUE REFERENCES quotations(id) ON DELETE RESTRICT,
  customer_id          BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  provider_id          BIGINT NOT NULL REFERENCES provider_profiles(user_id) ON DELETE RESTRICT,
  scheduled_start      TIMESTAMPTZ NOT NULL,
  scheduled_end        TIMESTAMPTZ NOT NULL,
  location             GEOGRAPHY(POINT, 4326) NOT NULL,
  location_label       TEXT,
  agreed_price         NUMERIC(12,2) NOT NULL CHECK (agreed_price >= 0),
  currency             CHAR(3) NOT NULL CHECK (currency IN ('USD', 'LBP')),
  status               TEXT NOT NULL DEFAULT 'confirmed'
                       CHECK (status IN ('confirmed', 'in_progress', 'completed', 'cancelled', 'no_show')),
  cancelled_by         BIGINT REFERENCES users(id) ON DELETE SET NULL,
  cancellation_reason  TEXT,
  cancelled_at         TIMESTAMPTZ,
  completed_at         TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (scheduled_end > scheduled_start),
  CHECK (status <> 'cancelled' OR cancelled_at IS NOT NULL),
  CHECK (status <> 'completed' OR completed_at IS NOT NULL),
  -- THE double-booking guard: a provider can never hold two active bookings
  -- whose time ranges overlap. Enforced by PostgreSQL even under concurrency.
  CONSTRAINT bookings_no_provider_overlap EXCLUDE USING gist (
    provider_id WITH =,
    tstzrange(scheduled_start, scheduled_end, '[)') WITH &&
  ) WHERE (status IN ('confirmed', 'in_progress'))
);
CREATE INDEX bookings_customer_idx ON bookings (customer_id, scheduled_start DESC);
CREATE INDEX bookings_provider_idx ON bookings (provider_id, scheduled_start DESC);
CREATE TRIGGER bookings_updated_at BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Who the booking involves and who shares the cost
CREATE TABLE booking_participants (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id        BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  user_id           BIGINT REFERENCES users(id) ON DELETE SET NULL,
  family_member_id  BIGINT REFERENCES family_members(id) ON DELETE SET NULL,
  role              TEXT NOT NULL CHECK (role IN ('beneficiary', 'cost_sharer', 'attendee')),
  share_amount      NUMERIC(12,2) CHECK (share_amount >= 0),
  CHECK (user_id IS NOT NULL OR family_member_id IS NOT NULL),
  CHECK (role <> 'cost_sharer' OR (user_id IS NOT NULL AND share_amount IS NOT NULL))
);
CREATE INDEX booking_participants_booking_idx ON booking_participants (booking_id);
CREATE INDEX booking_participants_user_idx ON booking_participants (user_id);

-- Audit trail of every status change and reschedule
CREATE TABLE booking_events (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id  BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  actor_id    BIGINT REFERENCES users(id) ON DELETE SET NULL,
  event_type  TEXT   NOT NULL CHECK (event_type IN ('created', 'status_changed', 'rescheduled', 'note')),
  from_status TEXT,
  to_status   TEXT,
  old_start   TIMESTAMPTZ,
  new_start   TIMESTAMPTZ,
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX booking_events_booking_idx ON booking_events (booking_id, created_at);

-- Reschedule = proposal by one side, accepted by the other
CREATE TABLE booking_reschedule_requests (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id    BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  requested_by  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  new_start     TIMESTAMPTZ NOT NULL,
  new_end       TIMESTAMPTZ NOT NULL,
  reason        TEXT,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at  TIMESTAMPTZ,
  CHECK (new_end > new_start)
);
CREATE UNIQUE INDEX booking_reschedule_one_pending_uq
  ON booking_reschedule_requests (booking_id) WHERE status = 'pending';

-- =====================================================================
-- 10. PAYMENTS (cash first)
-- =====================================================================
CREATE TABLE payments (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id     BIGINT NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  payer_user_id  BIGINT REFERENCES users(id) ON DELETE SET NULL,
  amount         NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  currency       CHAR(3) NOT NULL CHECK (currency IN ('USD', 'LBP')),
  method         TEXT NOT NULL DEFAULT 'cash' CHECK (method IN ('cash')),  -- extend when online payment is verified
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'refunded', 'waived')),
  recorded_by    BIGINT REFERENCES users(id) ON DELETE SET NULL,
  paid_at        TIMESTAMPTZ,
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (status <> 'paid' OR paid_at IS NOT NULL)
);
CREATE INDEX payments_booking_idx ON payments (booking_id);

-- =====================================================================
-- 11. REVIEWS
-- =====================================================================
CREATE TABLE reviews (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id   BIGINT   NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,  -- one review per booking
  reviewer_id  BIGINT   NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id  BIGINT   NOT NULL REFERENCES provider_profiles(user_id) ON DELETE CASCADE,
  rating       SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment      TEXT CHECK (char_length(comment) <= 2000),
  provider_reply TEXT CHECK (char_length(provider_reply) <= 2000),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX reviews_provider_idx ON reviews (provider_id, created_at DESC);

-- =====================================================================
-- 12. CHAT
-- =====================================================================
CREATE TABLE conversations (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id       BIGINT REFERENCES service_requests(id) ON DELETE SET NULL,
  booking_id       BIGINT REFERENCES bookings(id) ON DELETE SET NULL,
  customer_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_message_at  TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (customer_id <> provider_id)
);
-- One thread per customer/provider/request (NULLS NOT DISTINCT needs PG15+)
CREATE UNIQUE INDEX conversations_pair_request_uq
  ON conversations (customer_id, provider_id, request_id) NULLS NOT DISTINCT;

CREATE TABLE messages (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversation_id  BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body             TEXT   NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX messages_conversation_idx ON messages (conversation_id, id);

-- Membership = authorization. Read status = last message each person has read.
CREATE TABLE conversation_participants (
  conversation_id       BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id               BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_read_message_id  BIGINT REFERENCES messages(id) ON DELETE SET NULL,
  joined_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX conversation_participants_user_idx ON conversation_participants (user_id);

-- =====================================================================
-- 13. NOTIFICATIONS
-- =====================================================================
CREATE TABLE notifications (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type         TEXT   NOT NULL CHECK (type IN (
                 'request_received', 'quotation_received', 'quotation_accepted', 'quotation_rejected',
                 'booking_confirmed', 'booking_cancelled', 'booking_rescheduled', 'booking_completed',
                 'message_received', 'review_received', 'family_invitation', 'group_invitation',
                 'provider_verified', 'system')),
  title        TEXT   NOT NULL,
  body         TEXT,
  entity_type  TEXT,
  entity_id    BIGINT,
  read_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);
CREATE INDEX notifications_unread_idx ON notifications (user_id) WHERE read_at IS NULL;

-- =====================================================================
-- 14. ADMINISTRATION
-- =====================================================================
CREATE TABLE complaints (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reporter_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  against_user_id  BIGINT REFERENCES users(id) ON DELETE SET NULL,
  booking_id       BIGINT REFERENCES bookings(id) ON DELETE SET NULL,
  subject          TEXT   NOT NULL CHECK (char_length(subject) BETWEEN 3 AND 150),
  description      TEXT   NOT NULL CHECK (char_length(description) BETWEEN 10 AND 4000),
  status           TEXT   NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved', 'dismissed')),
  handled_by       BIGINT REFERENCES users(id) ON DELETE SET NULL,
  resolution       TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at      TIMESTAMPTZ
);
CREATE INDEX complaints_status_idx ON complaints (status, created_at);

-- =====================================================================
-- 15. GEOCODING CACHE (Nominatim results proxied through Express)
-- =====================================================================
CREATE TABLE geocode_cache (
  query_key   TEXT PRIMARY KEY,          -- normalised query + provider + params
  provider    TEXT NOT NULL,
  response    JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
