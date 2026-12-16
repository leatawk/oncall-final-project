-- =====================================================================
-- OnCall — Migration 007: businesses are live as soon as they are created
--
-- New professional accounts are now saved as 'verified' (see
-- createProvider in repositories/user.repository.js), so customers can
-- find a business right after it signs up. Administrators can still
-- suspend or reject a business at any time.
--
-- This migration puts the businesses that were waiting for approval
-- live too. Rejected and suspended businesses stay hidden.
-- =====================================================================

UPDATE provider_profiles
   SET verification_status = 'verified',
       verified_at = COALESCE(verified_at, now())
 WHERE verification_status = 'pending';
