-- Tests for mobile app releases (20261207140000_mobile_app_releases):
-- publish_mobile_app_release, set_mobile_min_app_version, get_mobile_app_config
-- and who may read releases.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ============================================================================
-- Setup
-- ============================================================================
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('10000000-0000-0000-a9b0-000000000001', '00000000-0000-0000-a9b0-000000000000', 'authenticated', 'authenticated',
   'rel-sysadmin@example.test', '', now(), now(), now()),
  ('10000000-0000-0000-a9b0-000000000002', '00000000-0000-0000-a9b0-000000000000', 'authenticated', 'authenticated',
   'rel-admin@example.test', '', now(), now(), now());
insert into public.user_masterdata_roles (user_id, role) values
  ('10000000-0000-0000-a9b0-000000000001', 'system_admin'),
  ('10000000-0000-0000-a9b0-000000000002', 'admin');

-- The uploaded APKs (the web page uploads them before publishing).
insert into storage.objects (bucket_id, name) values
  ('app-releases', '5/a.apk'),
  ('app-releases', '6/b.apk'),
  ('app-releases', '7/c.apk');

grant usage on schema extensions to authenticated;

create function pg_temp.publish(p_code integer, p_path text, p_required boolean default false, p_version text default '1.2.0')
returns uuid
language sql
as $$
  select public.publish_mobile_app_release(
    p_version, p_code, p_path, repeat('ab', 32), 1000, '  Faster sync  ', p_required);
$$;

-- ============================================================================
-- An admin (not a system admin) can't publish or read releases
-- ============================================================================
select set_config('request.jwt.claims',
  '{"sub": "10000000-0000-0000-a9b0-000000000002", "role": "authenticated"}', true);
set local role authenticated;

select throws_ok($$select pg_temp.publish(5, '5/a.apk')$$, '42501', null, 'Only system admins can publish a release');
select throws_ok($$select public.set_mobile_min_app_version('1.0.0')$$, '42501', null,
  'Only system admins can set the minimum version');
select throws_ok($$select * from public.get_mobile_app_config()$$, '42501', null,
  'Only system admins can read the mobile app config');

-- ============================================================================
-- System admin
-- ============================================================================
reset role;
select set_config('request.jwt.claims',
  '{"sub": "10000000-0000-0000-a9b0-000000000001", "role": "authenticated"}', true);
set local role authenticated;

select throws_ok($$select pg_temp.publish(5, '5/missing.apk')$$, '22023', null,
  'Publishing needs the APK to be uploaded first');
select throws_ok($$select pg_temp.publish(5, '5/a.apk', false, '1.2')$$, '22023', null,
  'The version must be major.minor.patch');
select lives_ok($$select pg_temp.publish(5, '5/a.apk')$$, 'A system admin publishes a release');

select results_eq(
  $$select min_app_version, latest_version, latest_version_code from public.get_mobile_app_config()$$,
  $$values ('0.0.0'::text, '1.2.0'::text, 5)$$,
  'The release becomes the latest; a release that is not required leaves min_app_version alone');

select throws_ok($$select pg_temp.publish(5, '6/b.apk')$$, '22023', null,
  'The version code must be higher than the current release');
select throws_ok($$select pg_temp.publish(4, '6/b.apk')$$, '22023', null,
  'An older version code is refused');

select lives_ok($$select pg_temp.publish(6, '6/b.apk', true, '1.3.0')$$, 'A required release publishes');
select results_eq(
  $$select min_app_version, latest_version, latest_version_code from public.get_mobile_app_config()$$,
  $$values ('1.3.0'::text, '1.3.0'::text, 6)$$,
  'A required release also raises min_app_version');

select is((select count(*) from public.mobile_app_release), 2::bigint, 'A system admin sees every release');
select is((select release_notes from public.mobile_app_release where version_code = 5), 'Faster sync',
  'Release notes are trimmed');

select lives_ok($$select public.set_mobile_min_app_version('1.2.0')$$, 'The minimum version can be lowered again');
select throws_ok($$select public.set_mobile_min_app_version('one')$$, '22023', null,
  'set_mobile_min_app_version checks the format');

-- ============================================================================
-- Phones read the config row through PowerSync (not as web users)
-- ============================================================================
reset role;
select results_eq(
  $$select latest_apk_path, latest_apk_sha256, latest_release_notes, min_app_version from public.mobile_app_config$$,
  $$values ('6/b.apk'::text, repeat('ab', 32), 'Faster sync'::text, '1.2.0'::text)$$,
  'mobile_app_config carries what the phone needs to download and check the APK');
select ok(
  not has_table_privilege('authenticated', 'public.mobile_app_config', 'SELECT'),
  'Web users still can''t select mobile_app_config directly');

-- Another role can't see releases.
select set_config('request.jwt.claims',
  '{"sub": "10000000-0000-0000-a9b0-000000000002", "role": "authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.mobile_app_release), 0::bigint, 'An admin sees no releases');

select * from finish();
rollback;
