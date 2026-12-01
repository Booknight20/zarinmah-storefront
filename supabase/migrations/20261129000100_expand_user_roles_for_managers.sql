-- ZarinMah Staging migration
-- Extend supported staff roles used by the admin workspace.
-- Review before applying; this file is not executed by the storefront deployment.

ALTER TABLE public.user_roles
  DROP CONSTRAINT IF EXISTS user_roles_role_check;

ALTER TABLE public.user_roles
  ADD CONSTRAINT user_roles_role_check
  CHECK (role IN ('user', 'listing_manager', 'member_manager', 'admin'));
