-- Tests for cumulative readings sent to admin
-- (20261214120000_cumulative_send_to_admin.sql): Send to admin on a failed
-- A5, the review row and inspection_value.review_status, the store left
-- alone, edits of a reading already sent, processing (approve, correct,
-- reject) and the offline comparisons after an approved lower reading.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ============================================================================
-- Setup (superuser: no RLS)
-- ============================================================================
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('10000000-0000-0000-5e7d-000000000001', '00000000-0000-0000-5e7d-000000000000', 'authenticated', 'authenticated',
   'sa-user@example.test', '', now(), now(), now()),
  ('10000000-0000-0000-5e7d-000000000002', '00000000-0000-0000-5e7d-000000000000', 'authenticated', 'authenticated',
   'sa-admin@example.test', '', now(), now(), now()),
  ('10000000-0000-0000-5e7d-000000000003', '00000000-0000-0000-5e7d-000000000000', 'authenticated', 'authenticated',
   'sa-viewer@example.test', '', now(), now(), now());
insert into public.user_masterdata_roles (user_id, role) values
  ('10000000-0000-0000-5e7d-000000000001', 'user'),
  ('10000000-0000-0000-5e7d-000000000002', 'admin'),
  ('10000000-0000-0000-5e7d-000000000003', 'viewer');

insert into public.region (id, name) values ('a0000000-0000-0000-5e7d-000000000001', 'SA-North');
insert into public.organisation (id, name) values ('a1000000-0000-0000-5e7d-000000000001', 'SA-ORG');
insert into public.location (id, name, region_id, organisation_id)
values ('a2000000-0000-0000-5e7d-000000000001', 'SA-Plant', 'a0000000-0000-0000-5e7d-000000000001', 'a1000000-0000-0000-5e7d-000000000001');
insert into public.asset_type (id, name) values ('a3000000-0000-0000-5e7d-000000000001', 'SA-Pump');
insert into public.asset (id, name, code, asset_type_id, location_id) values
  ('30000000-0000-0000-5e7d-000000000001', 'SA Pump 1', 'SA-P1', 'a3000000-0000-0000-5e7d-000000000001', 'a2000000-0000-0000-5e7d-000000000001'),
  ('30000000-0000-0000-5e7d-000000000002', 'SA Pump 2', 'SA-P2', 'a3000000-0000-0000-5e7d-000000000001', 'a2000000-0000-0000-5e7d-000000000001'),
  ('30000000-0000-0000-5e7d-000000000003', 'SA Pump 3', 'SA-P3', 'a3000000-0000-0000-5e7d-000000000001', 'a2000000-0000-0000-5e7d-000000000001');

insert into public.inspection (id, name, value_type, is_required, nr_of_images_required) values
  ('40000000-0000-0000-5e7d-000000000001', 'SA Meter', 'CUMULATIVE_VALUE', true, 0),
  ('40000000-0000-0000-5e7d-000000000002', 'SA Notes', 'TEXT', true, 0);

-- Pump 1 and Pump 2 meters stand at 1000; Pump 3 is set up by its section.
insert into public.inspection_cumulative_value (inspection_id, asset_id, latest_value) values
  ('40000000-0000-0000-5e7d-000000000001', '30000000-0000-0000-5e7d-000000000001', 1000),
  ('40000000-0000-0000-5e7d-000000000001', '30000000-0000-0000-5e7d-000000000002', 1000);

-- ============================================================================
-- Helpers
-- ============================================================================
create function pg_temp.as_user(p_n integer) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "10000000-0000-0000-5e7d-%s", "role": "authenticated"}', lpad(p_n::text, 12, '0')), true);
$$;

create function pg_temp.meter(p_id text, p_value numeric) returns jsonb language sql as $$
  select jsonb_build_object('id', p_id, 'inspection_id', '40000000-0000-0000-5e7d-000000000001',
    'is_current', true, 'decimal_value', p_value, 'images', '[]'::jsonb);
$$;
create function pg_temp.notes(p_id text, p_text text) returns jsonb language sql as $$
  select jsonb_build_object('id', p_id, 'inspection_id', '40000000-0000-0000-5e7d-000000000002',
    'is_current', true, 'text_value', p_text, 'images', '[]'::jsonb);
$$;

create function pg_temp.messages(p_result jsonb) returns text[] language sql as $$
  select coalesce(array_agg(m ->> 'message' order by ord), '{}')
  from jsonb_array_elements(p_result -> 'messages') with ordinality as t(m, ord);
$$;

create function pg_temp.store(p_asset text) returns numeric language sql as $$
  select latest_value from public.inspection_cumulative_value
  where inspection_id = '40000000-0000-0000-5e7d-000000000001' and asset_id = p_asset::uuid;
$$;

create function pg_temp.review(p_value text) returns public.inspection_cumulative_review language sql as $$
  select * from public.inspection_cumulative_review where inspection_value_id = p_value::uuid;
$$;

create temp table r (name text primary key, result jsonb);

select pg_temp.as_user(1);

-- ============================================================================
-- A failed A5 carries code cumulative_lower
-- ============================================================================
insert into r values ('F', public.save_inspection_activity(jsonb_build_object(
  'asset_id', '30000000-0000-0000-5e7d-000000000001',
  'values', jsonb_build_array(pg_temp.meter('90000000-0000-0000-5e7d-000000000001', 5)))));
select is((select (result ->> 'ok')::boolean from r where name = 'F'), false, 'F: 5 < 1000 fails');
select is((select result -> 'messages' -> 0 ->> 'code' from r where name = 'F'), 'cumulative_lower',
  'F: the A5 message carries code cumulative_lower');
select is((select count(*)::integer from public.inspection_cumulative_review), 0, 'F: nothing sent to admin');

-- ============================================================================
-- Send to admin: still fails for another reason
-- ============================================================================
insert into r values ('S0', public.save_inspection_activity(jsonb_build_object(
  'asset_id', '30000000-0000-0000-5e7d-000000000001',
  'send_to_admin', true,
  'values', jsonb_build_array(
    pg_temp.meter('90000000-0000-0000-5e7d-000000000001', 5),
    pg_temp.notes('90000000-0000-0000-5e7d-000000000002', '')))));
select is((select (result ->> 'ok')::boolean from r where name = 'S0'), false, 'S0: a missing required note still fails');
select is(pg_temp.messages((select result from r where name = 'S0')), array['Required'],
  'S0: only the note is reported, not the reading');
select is((select count(*)::integer from public.inspection_cumulative_review), 0, 'S0: nothing sent to admin');

-- ============================================================================
-- Send to admin: saved, held, store untouched
-- ============================================================================
insert into r values ('S', public.save_inspection_activity(jsonb_build_object(
  'asset_id', '30000000-0000-0000-5e7d-000000000001',
  'send_to_admin', true,
  'values', jsonb_build_array(
    pg_temp.meter('90000000-0000-0000-5e7d-000000000001', 5),
    pg_temp.notes('90000000-0000-0000-5e7d-000000000002', 'New meter fitted')))));
select is((select (result ->> 'ok')::boolean from r where name = 'S'), true, 'S: saved');
select is((select (result ->> 'sent_to_admin')::integer from r where name = 'S'), 1, 'S: one reading sent to admin');
select is((select decimal_value from public.inspection_value where id = '90000000-0000-0000-5e7d-000000000001'),
  5::numeric, 'S: the reading is saved as captured');
select is((select status::text from pg_temp.review('90000000-0000-0000-5e7d-000000000001')), 'pending', 'S: review pending');
select is((select (previous_value, submitted_value)::text from pg_temp.review('90000000-0000-0000-5e7d-000000000001')),
  '(1000,5)', 'S: the review keeps the previous and the submitted reading');
select is((select sent_by from pg_temp.review('90000000-0000-0000-5e7d-000000000001')),
  '10000000-0000-0000-5e7d-000000000001'::uuid, 'S: sent by the inspector');
select is((select review_status::text from public.inspection_value where id = '90000000-0000-0000-5e7d-000000000001'),
  'pending', 'S: inspection_value.review_status follows the review');
select is(pg_temp.store('30000000-0000-0000-5e7d-000000000001'), 1000::numeric, 'S: the store is not moved');

-- A reading that passes is not sent, even with send_to_admin.
insert into r values ('S2', public.save_inspection_activity(jsonb_build_object(
  'asset_id', '30000000-0000-0000-5e7d-000000000002',
  'send_to_admin', true,
  'values', jsonb_build_array(pg_temp.meter('90000000-0000-0000-5e7d-000000000010', 1010)))));
select is((select (result ->> 'sent_to_admin')::integer from r where name = 'S2'), 0, 'S2: a passing reading is not sent');
select is(pg_temp.store('30000000-0000-0000-5e7d-000000000002'), 1010::numeric, 'S2: and moves the store as usual');

-- ============================================================================
-- Edits today of a reading already sent
-- ============================================================================
-- Unchanged: no A5, the review stays.
insert into r values ('E1', public.save_inspection_activity(jsonb_build_object(
  'id', (select result ->> 'id' from r where name = 'S'),
  'values', jsonb_build_array(
    pg_temp.meter('90000000-0000-0000-5e7d-000000000001', 5),
    pg_temp.notes('90000000-0000-0000-5e7d-000000000002', 'New meter fitted today')))));
select is((select (result ->> 'ok')::boolean from r where name = 'E1'), true, 'E1: unchanged reading saves without Send to admin');
select is((select status::text from pg_temp.review('90000000-0000-0000-5e7d-000000000001')), 'pending', 'E1: review still pending');
select is(pg_temp.store('30000000-0000-0000-5e7d-000000000001'), 1000::numeric, 'E1: store still not moved');

-- Changed and still lower: A5 again.
insert into r values ('E2', public.save_inspection_activity(jsonb_build_object(
  'id', (select result ->> 'id' from r where name = 'S'),
  'values', jsonb_build_array(
    pg_temp.meter('90000000-0000-0000-5e7d-000000000001', 6),
    pg_temp.notes('90000000-0000-0000-5e7d-000000000002', 'x')))));
select is(pg_temp.messages((select result from r where name = 'E2')), array['Must be >= to previous value of 1000'],
  'E2: a changed reading is checked again');

-- Changed and sent again: the review restarts with the new reading.
insert into r values ('E3', public.save_inspection_activity(jsonb_build_object(
  'id', (select result ->> 'id' from r where name = 'S'),
  'send_to_admin', true,
  'values', jsonb_build_array(
    pg_temp.meter('90000000-0000-0000-5e7d-000000000001', 6),
    pg_temp.notes('90000000-0000-0000-5e7d-000000000002', 'x')))));
select is((select submitted_value from pg_temp.review('90000000-0000-0000-5e7d-000000000001')), 6::numeric,
  'E3: the review holds the new reading');
select is((select count(*)::integer from public.inspection_cumulative_review
           where inspection_value_id = '90000000-0000-0000-5e7d-000000000001'), 1, 'E3: still one review');

-- ============================================================================
-- Processing
-- ============================================================================
select throws_ok(
  $$select public.process_cumulative_review((select id from pg_temp.review('90000000-0000-0000-5e7d-000000000001')), true)$$,
  '42501', 'Only admins can process readings sent to admin.', 'a field user can''t process');
select pg_temp.as_user(3);
select throws_ok(
  $$select public.process_cumulative_review((select id from pg_temp.review('90000000-0000-0000-5e7d-000000000001')), false)$$,
  '42501', 'Only admins can process readings sent to admin.', 'a viewer can''t process');

select pg_temp.as_user(2);
insert into r values ('A', public.process_cumulative_review(
  (select id from pg_temp.review('90000000-0000-0000-5e7d-000000000001')), true, null, 'Meter replaced'));
select is((select result from r where name = 'A'), '{"status": "approved", "store_updated": true}'::jsonb, 'A: approved');
select is((select (status::text, approved_value, admin_comment, processed_by)::text
           from pg_temp.review('90000000-0000-0000-5e7d-000000000001')),
  '(approved,6,"Meter replaced",10000000-0000-0000-5e7d-000000000002)', 'A: the review records the decision');
select is(pg_temp.store('30000000-0000-0000-5e7d-000000000001'), 6::numeric, 'A: the store takes the approved reading');
select is((select review_status::text from public.inspection_value where id = '90000000-0000-0000-5e7d-000000000001'),
  'approved', 'A: review_status follows');
select is(
  (select source from public.inspection_cumulative_value_change c
   join public.inspection_cumulative_value v on v.id = c.cumulative_value_id
   where v.inspection_id = '40000000-0000-0000-5e7d-000000000001' and v.asset_id = '30000000-0000-0000-5e7d-000000000001'
   order by c.id desc limit 1),
  'inspection', 'A: the store change is audited against the inspection');
select throws_ok(
  $$select public.process_cumulative_review((select id from pg_temp.review('90000000-0000-0000-5e7d-000000000001')), false)$$,
  'P0001', 'That reading has already been processed.', 'A: can''t be processed twice');

-- After approval the next PWA reading compares with it.
select pg_temp.as_user(1);
insert into r values ('N', public.save_inspection_activity(jsonb_build_object(
  'asset_id', '30000000-0000-0000-5e7d-000000000001',
  'values', jsonb_build_array(pg_temp.meter('90000000-0000-0000-5e7d-000000000003', 7)))));
select is((select (result ->> 'ok')::boolean from r where name = 'N'), true, 'N: 7 after the approved 6 passes');

-- ============================================================================
-- Approve with a correction, and reject (Pump 2, store at 1010)
-- ============================================================================
insert into r values ('C', public.save_inspection_activity(jsonb_build_object(
  'asset_id', '30000000-0000-0000-5e7d-000000000002',
  'send_to_admin', true,
  'values', jsonb_build_array(pg_temp.meter('90000000-0000-0000-5e7d-000000000011', 101)))));
select pg_temp.as_user(2);
insert into r values ('C ok', public.process_cumulative_review(
  (select id from pg_temp.review('90000000-0000-0000-5e7d-000000000011')), true, 1011, 'Misread digit'));
select is((select (decimal_value, display_value)::text from public.inspection_value where id = '90000000-0000-0000-5e7d-000000000011'),
  '(1011,1011)', 'C: the correction is saved on the value with its display value');
select is((select approved_value from pg_temp.review('90000000-0000-0000-5e7d-000000000011')), 1011::numeric,
  'C: approved_value is the correction');
select is(pg_temp.store('30000000-0000-0000-5e7d-000000000002'), 1011::numeric, 'C: the store takes the correction');

select pg_temp.as_user(1);
insert into r values ('R', public.save_inspection_activity(jsonb_build_object(
  'asset_id', '30000000-0000-0000-5e7d-000000000002',
  'send_to_admin', true,
  'values', jsonb_build_array(pg_temp.meter('90000000-0000-0000-5e7d-000000000012', 3)))));
select pg_temp.as_user(2);
insert into r values ('R ok', public.process_cumulative_review(
  (select id from pg_temp.review('90000000-0000-0000-5e7d-000000000012')), false, null, 'Wrong meter'));
select is((select result from r where name = 'R ok'), '{"status": "rejected", "store_updated": false}'::jsonb, 'R: rejected');
select is((select decimal_value from public.inspection_value where id = '90000000-0000-0000-5e7d-000000000012'),
  3::numeric, 'R: the reading stays on the inspection');
select is((select review_status::text from public.inspection_value where id = '90000000-0000-0000-5e7d-000000000012'),
  'rejected', 'R: marked rejected');
select is(pg_temp.store('30000000-0000-0000-5e7d-000000000002'), 1011::numeric, 'R: the store is left as it is');

-- An admin's value edit of a rejected reading doesn't move the store.
select lives_ok(
  $$select public.update_inspection_value('90000000-0000-0000-5e7d-000000000012', '{"decimal_value": 4}'::jsonb)$$,
  'R: an admin can still edit the rejected value');
select is(pg_temp.store('30000000-0000-0000-5e7d-000000000002'), 1011::numeric, 'R: that edit leaves the store');

-- The grid view lists every review.
select is((select count(*)::integer from public.inspection_cumulative_review_grid), 3, 'grid: three reviews');
select is((select (status::text, asset_name, inspection_name, sent_by_name is not null, processed_by_name is not null)::text
           from public.inspection_cumulative_review_grid
           where inspection_value_id = '90000000-0000-0000-5e7d-000000000012'),
  '(rejected,"SA Pump 2","SA Meter",t,t)', 'grid: names and status');

-- ============================================================================
-- Offline (captured_at) after an approved lower reading (Pump 3)
-- ============================================================================
select pg_temp.as_user(1);
create function pg_temp.read3(p_activity text, p_value text, p_n numeric, p_ago interval, p_send boolean default false)
returns jsonb language sql as $$
  select public.save_inspection_activity(jsonb_build_object(
    'activity_id', p_activity,
    'captured_at', now() - p_ago,
    'asset_id', '30000000-0000-0000-5e7d-000000000003',
    'send_to_admin', p_send,
    'values', jsonb_build_array(pg_temp.meter(p_value, p_n))));
$$;

-- 900 and 950 earlier; a new meter reads 2, sent and approved.
insert into r values ('O1', pg_temp.read3('b0000000-0000-0000-5e7d-000000000031', '90000000-0000-0000-5e7d-000000000031', 900, '5 hours'));
insert into r values ('O2', pg_temp.read3('b0000000-0000-0000-5e7d-000000000032', '90000000-0000-0000-5e7d-000000000032', 950, '4 hours'));
insert into r values ('O3', pg_temp.read3('b0000000-0000-0000-5e7d-000000000033', '90000000-0000-0000-5e7d-000000000033', 2, '3 hours'));
select is(pg_temp.messages((select result from r where name = 'O3')), array['Must be >= to previous value of 950'],
  'O3: offline, 2 after 950 fails');
insert into r values ('O3 sent', pg_temp.read3('b0000000-0000-0000-5e7d-000000000033', '90000000-0000-0000-5e7d-000000000033', 2, '3 hours', true));
select is((select (result ->> 'sent_to_admin')::integer from r where name = 'O3 sent'), 1, 'O3: sent to admin offline');
select is(pg_temp.store('30000000-0000-0000-5e7d-000000000003'), 950::numeric, 'O3: the store stays at 950');

-- While pending, the lower reading isn't "the previous reading".
insert into r values ('O4', pg_temp.read3('b0000000-0000-0000-5e7d-000000000034', '90000000-0000-0000-5e7d-000000000034', 4, '2 hours'));
select is(pg_temp.messages((select result from r where name = 'O4')), array['Must be >= to previous value of 950'],
  'O4: a pending reading is not the previous reading');

select pg_temp.as_user(2);
select lives_ok(
  $$select public.process_cumulative_review((select id from pg_temp.review('90000000-0000-0000-5e7d-000000000033')), true)$$,
  'O3: approved');
select is(pg_temp.store('30000000-0000-0000-5e7d-000000000003'), 2::numeric, 'O3: the store is 2');

-- Now the latest accepted earlier reading (2) is the previous one, not the
-- highest (950).
select pg_temp.as_user(1);
insert into r values ('O5', pg_temp.read3('b0000000-0000-0000-5e7d-000000000035', '90000000-0000-0000-5e7d-000000000035', 4, '2 hours'));
select is((select (result ->> 'ok')::boolean from r where name = 'O5'), true, 'O5: offline 4 after the approved 2 passes');
select is(pg_temp.store('30000000-0000-0000-5e7d-000000000003'), 4::numeric, 'O5: the store moves to 4');

-- An old capture from before the new meter uploads late: it compares with
-- the readings before it (950) and passes, but doesn't move the store.
insert into r values ('O6', pg_temp.read3('b0000000-0000-0000-5e7d-000000000036', '90000000-0000-0000-5e7d-000000000036', 960, '210 minutes'));
select is((select (result ->> 'ok')::boolean from r where name = 'O6'), true, 'O6: the late 960 is accepted');
select is(pg_temp.store('30000000-0000-0000-5e7d-000000000003'), 4::numeric,
  'O6: a later accepted reading exists, so the store stays at 4');

-- Approving a reading when a later one is already accepted leaves the store.
insert into r values ('O7', pg_temp.read3('b0000000-0000-0000-5e7d-000000000037', '90000000-0000-0000-5e7d-000000000037', 1, '150 minutes', true));
select is((select (result ->> 'sent_to_admin')::integer from r where name = 'O7'), 1, 'O7: 1 after the approved 2 is sent');
select pg_temp.as_user(2);
insert into r values ('O7 ok', public.process_cumulative_review(
  (select id from pg_temp.review('90000000-0000-0000-5e7d-000000000037')), true));
select is((select result ->> 'store_updated' from r where name = 'O7 ok'), 'false',
  'O7: approved, but the later 4 keeps the store');
select is(pg_temp.store('30000000-0000-0000-5e7d-000000000003'), 4::numeric, 'O7: the store stays at 4');

-- ============================================================================
-- Deleting the activity removes its review
-- ============================================================================
select lives_ok(
  $$select public.delete_inspection_activity((select (result ->> 'id')::uuid from r where name = 'R'))$$,
  'delete: the rejected inspection is deleted');
select is((select count(*)::integer from public.inspection_cumulative_review
           where inspection_value_id = '90000000-0000-0000-5e7d-000000000012'), 0, 'delete: its review goes with it');

select * from finish();
rollback;
