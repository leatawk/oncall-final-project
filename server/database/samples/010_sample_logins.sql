-- =====================================================================
-- Sample data (development only): log in as any sample account
--
-- Lets you try OnCall from both sides on your own computer, for example
-- message a sample business as a customer, then log in as that business
-- to answer. Every sample account gets the same password:
--
--     SamplePass123
--
-- The email of each sample business is shown on its profile while the
-- server runs in development. The server refuses sample logins when
-- NODE_ENV=production, and `npm run db:samples:remove` deletes every
-- sample account.
-- =====================================================================
UPDATE users
   SET password_hash = '$2b$10$TO99GbrSvimRuQT..y1tgeepDEl3OVjEPwx6L8ho//VjolHK1ZHay'
 WHERE is_sample;
