-- =====================================================================
-- OnCall — Migration 003: Google Maps location details
--
-- Adds the full address and the Google place ID next to every stored
-- location, so the interface can show a clear address and the server can
-- refer back to the place later. Nothing is removed or renamed, so existing
-- rows, requests and bookings keep working unchanged.
--
-- What is stored, and why it is allowed:
--   * latitude/longitude  = the pin the user confirmed (their own data)
--   * formatted_address and the address parts = Google Geocoding result for
--     that pin, kept only on the record of the user who asked for it
--     (Google Maps Platform Service Specific Terms, Geocoding API 6.3.2)
--   * place_id = Google place ID (may be stored indefinitely)
--
-- Runs through:  npm run db:migrate   (wrapped in a transaction by the runner)
-- =====================================================================

-- Saved customer addresses
ALTER TABLE addresses ADD COLUMN formatted_address TEXT CHECK (char_length(formatted_address) <= 300);
ALTER TABLE addresses ADD COLUMN place_id          TEXT CHECK (char_length(place_id) <= 300);

-- Where a requested job takes place (snapshot, like location / location_label)
ALTER TABLE service_requests ADD COLUMN location_address  TEXT CHECK (char_length(location_address) <= 300);
ALTER TABLE service_requests ADD COLUMN location_place_id TEXT CHECK (char_length(location_place_id) <= 300);

-- Provider coverage areas: the address of each area's centre
ALTER TABLE provider_service_areas ADD COLUMN formatted_address TEXT CHECK (char_length(formatted_address) <= 300);
ALTER TABLE provider_service_areas ADD COLUMN place_id          TEXT CHECK (char_length(place_id) <= 300);
ALTER TABLE provider_service_areas ADD COLUMN updated_at        TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE provider_service_areas ADD CONSTRAINT provider_service_areas_label_len
  CHECK (char_length(label) BETWEEN 1 AND 80);
CREATE TRIGGER provider_service_areas_updated_at BEFORE UPDATE ON provider_service_areas
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- The OpenStreetMap (Nominatim) search cache is no longer filled: address search
-- now happens in the browser with Google Places. Old rows are cleared because
-- they came from a different provider; the table itself is kept.
DELETE FROM geocode_cache WHERE provider = 'nominatim';
