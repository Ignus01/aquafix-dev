-- public.login_email: username or email -> the email Supabase Auth signs in with.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('10000000-0000-0000-1e1e-000000000001', '00000000-0000-0000-1e1e-000000000000', 'authenticated', 'authenticated',
   'le-one@example.test', '', now(), now(), now()),
  ('10000000-0000-0000-1e1e-000000000002', '00000000-0000-0000-1e1e-000000000000', 'authenticated', 'authenticated',
   'le-two@example.test', '', now(), now(), now()),
  ('10000000-0000-0000-1e1e-000000000003', '00000000-0000-0000-1e1e-000000000000', 'authenticated', 'authenticated',
   'le-three@example.test', '', now(), now(), now());
insert into public.profiles (id, username) values
  ('10000000-0000-0000-1e1e-000000000001', 'LeOne'),
  ('10000000-0000-0000-1e1e-000000000002', 'le-dup'),
  ('10000000-0000-0000-1e1e-000000000003', 'LE-DUP');

set local role anon;

select is(public.login_email('someone@example.test'), 'someone@example.test', 'an email comes back as typed');
select is(public.login_email('  someone@example.test '), 'someone@example.test', 'an email is trimmed');
select is(public.login_email('LeOne'), 'le-one@example.test', 'exact username');
select is(public.login_email(' leone '), 'le-one@example.test', 'username, any case, trimmed');
select is(public.login_email('le-dup'), 'le-two@example.test', 'exact spelling wins over a case-insensitive clash');
select is(public.login_email('Le-Dup'), null, 'ambiguous case-insensitive match finds nothing');
select is(public.login_email('nobody-here'), null, 'unknown username');
select is(public.login_email(''), null, 'blank');
select is(public.login_email(null), null, 'null');

select * from finish();
rollback;
