-- Sign in with a username or an email. Supabase Auth only signs in by email,
-- so the login screens (web/PWA and the phone app) first turn what was typed
-- into the account's email with this function, then sign in with that email.
--
-- Anything containing "@" is treated as an email and returned as typed. A
-- username matches exactly first; failing that, case-insensitively, but only
-- when exactly one profile matches (usernames are unique by exact spelling).
-- Returns null when nothing matches, and the login screen then says
-- "invalid username/email or password" like any other failed sign-in.
--
-- It runs before sign-in, so anon may call it. It reveals only the email of
-- a username the caller already knows.

create or replace function public.login_email(p_login text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  with login as (select btrim(coalesce(p_login, '')) as v)
  select case
    when (select v from login) = '' then null
    when position('@' in (select v from login)) > 0 then (select v from login)
    else coalesce(
      (select u.email::text
         from public.profiles p
         join auth.users u on u.id = p.id
        where p.username = (select v from login)),
      (select min(u.email::text)
         from public.profiles p
         join auth.users u on u.id = p.id
        where lower(btrim(p.username)) = lower((select v from login))
       having count(*) = 1)
    )
  end;
$$;

revoke execute on function public.login_email(text) from public;
grant execute on function public.login_email(text) to anon, authenticated;
