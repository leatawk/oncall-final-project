-- =====================================================================
-- OnCall — Migration 006: automatic replies in chat
--
-- When a customer writes the first message of a new conversation, the
-- business answers at once with its automatic reply (stored as a real
-- message, marked as automated). Uses the EXISTING tables only.
--
-- messages:
--   * sender_type: 'user' (written by a person) or 'automated' (sent by
--     OnCall on the business's behalf; sender_id is the business)
--   * client_ref: a reference the app sends with each message, so a retry
--     or a double click stores the message once
--   * at most one automatic reply per conversation (unique index)
-- provider_profiles:
--   * auto_reply_enabled (on for every business, old and new)
--   * auto_reply_message (the business's own text; NULL = the default)
-- =====================================================================

ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS sender_type TEXT NOT NULL DEFAULT 'user',
  ADD COLUMN IF NOT EXISTS client_ref  UUID;

ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_sender_type_check;
ALTER TABLE messages ADD CONSTRAINT messages_sender_type_check CHECK (sender_type IN ('user', 'automated'));

CREATE UNIQUE INDEX IF NOT EXISTS messages_one_auto_reply_idx
  ON messages (conversation_id) WHERE sender_type = 'automated';

CREATE UNIQUE INDEX IF NOT EXISTS messages_client_ref_idx
  ON messages (conversation_id, sender_id, client_ref) WHERE client_ref IS NOT NULL;

ALTER TABLE provider_profiles
  ADD COLUMN IF NOT EXISTS auto_reply_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS auto_reply_message TEXT;

ALTER TABLE provider_profiles DROP CONSTRAINT IF EXISTS provider_profiles_auto_reply_length;
ALTER TABLE provider_profiles ADD CONSTRAINT provider_profiles_auto_reply_length
  CHECK (auto_reply_message IS NULL OR char_length(auto_reply_message) BETWEEN 1 AND 1000);
