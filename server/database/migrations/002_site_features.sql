-- =====================================================================
-- OnCall — Migration 002: website features (sections 1–6 of the design spec)
--
--  * users.is_sample      -> development sample accounts, always labelled in the UI
--  * addresses.street / apartment -> the address details the location page collects
--  * provider search helpers (indexes)
--
-- Runs through:  npm run db:migrate   (wrapped in a transaction by the runner)
-- =====================================================================

-- Sample accounts are created by "npm run db:samples" for development only.
-- They can never log in (their password hash is not a valid bcrypt hash)
-- and the interface shows a "Sample" badge on every one of them.
ALTER TABLE users ADD COLUMN is_sample BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX users_is_sample_idx ON users (is_sample) WHERE is_sample;

-- The location page asks for building, street, floor, apartment and directions.
ALTER TABLE addresses ADD COLUMN street    TEXT CHECK (char_length(street) <= 150);
ALTER TABLE addresses ADD COLUMN apartment TEXT CHECK (char_length(apartment) <= 30);
ALTER TABLE addresses ADD CONSTRAINT addresses_building_len CHECK (char_length(building) <= 100);
ALTER TABLE addresses ADD CONSTRAINT addresses_floor_len    CHECK (char_length(floor) <= 20);

-- Provider search: "who offers this service" and "who is available on this weekday"
CREATE INDEX provider_services_provider_idx ON provider_services (provider_id) WHERE is_active;
CREATE INDEX provider_service_areas_active_idx ON provider_service_areas (provider_id) WHERE is_active;
