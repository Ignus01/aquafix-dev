-- A role for staff who look after accounts and nothing else: open Admin →
-- User Management, create users, reset passwords and assign the ordinary
-- roles (admin, user, viewer). Only a system_admin grants system_admin or
-- usermanagement_admin, and a usermanagement_admin can't change the roles or
-- password of an account holding either (web/src/app/admin/users/actions.ts).
--
-- Account work runs in the web app's server actions with the service role,
-- so no RLS policy names this role. Every existing policy lists the roles it
-- allows (has_masterdata_role), so the new value grants no data access.
-- PowerSync's sync rules (powersync/sync-config.yaml) list the capture roles
-- for the same reason.

alter type public.masterdata_role add value if not exists 'usermanagement_admin';
