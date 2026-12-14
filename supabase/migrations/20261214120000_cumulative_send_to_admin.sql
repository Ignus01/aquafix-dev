-- Cumulative readings sent to admin.
--
-- A required CUMULATIVE_VALUE reading lower than the previous one fails
-- save_inspection_activity (A5, "Must be >= to previous value of …"). Once a
-- Save has failed that way, the PWA, the phone and the desktop capture form
-- offer "Send to admin": the same Save again with `send_to_admin: true`. The
-- inspection is then saved as usual (other values, photos, instruction
-- progress, last inspection date), except that each reading that fails A5:
--   * is saved as captured, with a review row (inspection_cumulative_review,
--     status 'pending');
--   * does not move the cumulative store.
-- Every other check still applies: a Save that fails for another reason
-- still fails.
--
-- An admin processes the review in Work → Sent to admin
-- (process_cumulative_review):
--   * approve: the reading stands, or is corrected by the admin, and the
--     cumulative store takes it (a replaced or rolled-over meter), unless a
--     reading captured later has already been accepted;
--   * reject: the reading stays on the inspection for the record, marked
--     rejected, and the store is left as it is.
--
-- inspection_value.review_status copies the review's status (by trigger), so
-- the phone, which syncs inspection_value, knows which of its readings are
-- waiting for an admin or were rejected.
--
-- Comparisons ("the previous reading"), changed here:
--   * A pending or rejected reading is never "the previous reading", nor a
--     "later reading" that stops the store from moving.
--   * Offline saves (captured_at) compared with the highest reading captured
--     earlier. After an approved lower reading (a new meter) the old, higher
--     readings would have failed every later phone save, so they now compare
--     with the latest accepted reading captured earlier (by inspection date),
--     else the store. For a meter that only goes up the two are the same.
--   * An offline reading that uploads after a later reading was accepted no
--     longer moves the store (it could undo an approved lower reading).
--   * A reading already sent to admin and saved again unchanged (the
--     inspector edits another value of the same inspection today) skips A5
--     and keeps its review; changed, it is checked again: passing drops the
--     review, failing needs Send to admin again.

create type public.inspection_review_status as enum ('pending', 'approved', 'rejected');

-- ============================================================================
-- inspection_cumulative_review — one per reading sent to admin
-- ============================================================================
create table public.inspection_cumulative_review (
  id uuid primary key default gen_random_uuid(),
  reference bigint generated always as identity (start with 1) not null unique,
  inspection_value_id uuid not null references public.inspection_value (id) on delete cascade,
  inspection_activity_id uuid not null references public.inspection_activity (id) on delete cascade,
  inspection_id uuid not null references public.inspection (id) on delete cascade,
  asset_id uuid not null references public.asset (id) on delete cascade,
  status public.inspection_review_status not null default 'pending',
  -- The reading A5 compared with when it was sent, and the reading sent.
  previous_value numeric not null,
  submitted_value numeric not null,
  -- The reading the admin accepted: the one sent, or the admin's correction.
  approved_value numeric,
  admin_comment text not null default '',
  sent_at timestamptz not null default now(),
  sent_by uuid references auth.users (id) on delete set null,
  processed_at timestamptz,
  processed_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint inspection_cumulative_review_value_key unique (inspection_value_id),
  constraint inspection_cumulative_review_processed_check check ((status = 'pending') = (processed_at is null)),
  constraint inspection_cumulative_review_approved_check check (status <> 'approved' or approved_value is not null)
);

create index inspection_cumulative_review_pending_idx on public.inspection_cumulative_review (sent_at)
  where status = 'pending';
create index inspection_cumulative_review_activity_idx on public.inspection_cumulative_review (inspection_activity_id);
create index inspection_cumulative_review_pair_idx on public.inspection_cumulative_review (inspection_id, asset_id);
-- The Sent to admin grid's default sort (Changed, newest first).
create index inspection_cumulative_review_changed_idx on public.inspection_cumulative_review (updated_at desc, id);

create trigger inspection_cumulative_review_set_updated_at
  before update on public.inspection_cumulative_review
  for each row execute function public.set_updated_at();

alter table public.inspection_cumulative_review enable row level security;

-- Every inspection role reads them (as inspection values); writes only
-- through save_inspection_activity and process_cumulative_review.
create policy inspection_cumulative_review_select on public.inspection_cumulative_review for select
  to authenticated
  using ((select public.is_inspection_reader()));

revoke insert, update, delete on public.inspection_cumulative_review from anon, authenticated;

-- ============================================================================
-- inspection_value.review_status — the review's status, kept by trigger
-- ============================================================================
alter table public.inspection_value add column review_status public.inspection_review_status;

create function public.inspection_cumulative_review_sync_value()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    update public.inspection_value set review_status = null
    where id = old.inspection_value_id and review_status is not null;
  else
    update public.inspection_value set review_status = new.status
    where id = new.inspection_value_id and review_status is distinct from new.status;
  end if;
  return null;
end;
$$;

revoke execute on function public.inspection_cumulative_review_sync_value() from public, anon, authenticated;

create trigger inspection_cumulative_review_sync_value
  after insert or delete or update of status on public.inspection_cumulative_review
  for each row execute function public.inspection_cumulative_review_sync_value();

-- An accepted reading: not waiting for an admin and not rejected.
create function public.is_accepted_reading(p_status public.inspection_review_status)
returns boolean
language sql
immutable
as $$
  select p_status is null or p_status = 'approved';
$$;

revoke execute on function public.is_accepted_reading(public.inspection_review_status) from public, anon;
grant execute on function public.is_accepted_reading(public.inspection_review_status) to authenticated;

-- ============================================================================
-- save_inspection_activity — as in 20261104140000_offline_capture_rpcs.sql,
-- plus Send to admin (see the header). New payload field:
--   send_to_admin   true once a Save has failed A5 and the inspector chose
--                   Send to admin: readings that fail A5 are saved and sent
--                   to admin instead of failing the Save.
-- New in the result:
--   ok:true    sent_to_admin: the number of readings sent to admin
--   ok:false   an A5 message carries code: 'cumulative_lower', which is what
--              the clients show Send to admin for.
-- ============================================================================
create or replace function public.save_inspection_activity(p_activity jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := nullif(p_activity ->> 'id', '')::uuid;
  v_asset_id uuid := nullif(p_activity ->> 'asset_id', '')::uuid;
  v_instruction_id uuid := nullif(p_activity ->> 'instruction_id', '')::uuid;
  v_payload jsonb := coalesce(p_activity -> 'values', '[]'::jsonb);
  v_values jsonb := '[]'::jsonb;
  v_activity public.inspection_activity;
  v_asset public.asset;
  v_allocation public.instruction_asset_allocation;
  v_existing public.inspection_value;
  v_insp public.inspection;
  v_rule public.inspection_rule;
  v_fb public.feedback;
  v_option public.inspection_drop_down_option;
  v jsonb;
  img jsonb;
  v_value_id uuid;
  v_is_current boolean;
  v_dec numeric;
  v_latest numeric;
  v_image_count integer;
  v_req integer;
  v_attempts integer;
  v_ok boolean;
  v_valid boolean := true;
  v_messages jsonb := '[]'::jsonb;
  v_retries jsonb := '[]'::jsonb;
  v_retry_counts jsonb := '{}'::jsonb;
  v_grading_id uuid;
  v_gradings uuid[] := '{}';
  v_display text;
  v_keep uuid[];
  v_removed text[] := '{}';
  v_paths text[];
  v_order integer := 0;
  v_tz text := public.app_time_zone();
  -- Offline capture.
  v_command_id uuid := nullif(p_activity ->> 'command_id', '')::uuid;
  v_client_id uuid := nullif(p_activity ->> 'activity_id', '')::uuid;
  v_captured_at timestamptz := nullif(p_activity ->> 'captured_at', '')::timestamptz;
  v_new_id uuid;            -- the phone's id for a new activity
  v_stored jsonb;
  -- Send to admin (new).
  v_send_to_admin boolean := coalesce((p_activity ->> 'send_to_admin')::boolean, false);
  v_reviews jsonb := '{}'::jsonb;   -- value id -> the previous reading it failed against
  v_keep_review boolean;
  v_sent integer := 0;
begin
  -- Offline capture: a command already saved returns its first result.
  v_stored := public.client_command_result(v_command_id, 'save_inspection_activity');
  if v_stored is not null then
    return v_stored;
  end if;

  if not public.is_inspection_writer() then
    raise exception using errcode = '42501', message = 'You don''t have permission to save inspections.';
  end if;
  if jsonb_typeof(v_payload) <> 'array' then
    raise exception using errcode = 'P0001', message = 'The inspection has no values.';
  end if;
  perform public.assert_captured_at(v_captured_at);

  -- Offline capture: the phone's activity id edits that activity if it
  -- exists, else names the new one.
  if v_id is null and v_client_id is not null then
    if exists (select 1 from public.inspection_activity where id = v_client_id) then
      v_id := v_client_id;
    else
      v_new_id := v_client_id;
    end if;
  end if;

  -- --------------------------------------------------------------------------
  -- The activity, the asset and the instruction allocation
  -- --------------------------------------------------------------------------
  if v_id is not null then
    select * into v_activity from public.inspection_activity where id = v_id for update;
    if not found then
      raise exception using errcode = 'P0001', message = 'That inspection no longer exists.';
    end if;
    -- IAC-R06: the inspector's own activities from today. Offline capture:
    -- "today" is the day the edit was captured, not the day it uploads.
    if v_activity.created_by is distinct from v_uid
      or (v_activity.inspection_date at time zone v_tz)::date
         <> coalesce((v_captured_at at time zone v_tz)::date, public.app_today()) then
      raise exception using errcode = '42501',
        message = 'You can only edit your own inspections from today.';
    end if;
    v_asset_id := v_activity.asset_id;
    v_instruction_id := v_activity.instruction_id;
  elsif v_asset_id is null then
    raise exception using errcode = 'P0001', message = 'Asset is required.';
  end if;

  select * into v_asset from public.asset where id = v_asset_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'That asset no longer exists.';
  end if;

  if v_id is null and v_instruction_id is not null then
    select * into v_allocation
    from public.instruction_asset_allocation
    where instruction_id = v_instruction_id and asset_id = v_asset_id;
    if not found then
      raise exception using errcode = 'P0001', message = 'This asset is not on that instruction.';
    end if;
    -- INS-R07: a completed allocation can't be inspected again.
    if v_allocation.is_completed then
      raise exception using errcode = 'P0001',
        message = format('%s has already been Inspected.', v_asset.name);
    end if;
  end if;

  -- --------------------------------------------------------------------------
  -- Normalise the payload. Existing superseded values stay superseded and
  -- keep their reading (read-only on the page); ids and images must belong
  -- where they claim to.
  -- --------------------------------------------------------------------------
  for v in select value from jsonb_array_elements(v_payload)
  loop
    v_value_id := nullif(v ->> 'id', '')::uuid;
    if v_value_id is null then
      raise exception using errcode = 'P0001', message = 'Every value needs an id.';
    end if;

    select * into v_insp from public.inspection where id = nullif(v ->> 'inspection_id', '')::uuid;
    if not found then
      raise exception using errcode = 'P0001', message = 'An inspection on this form no longer exists — reload and try again.';
    end if;

    v_existing := null;
    select * into v_existing from public.inspection_value where id = v_value_id;
    if found and v_existing.inspection_activity_id is distinct from v_id then
      raise exception using errcode = 'P0001', message = 'A value on this form belongs to another inspection.';
    end if;
    if v_existing.id is not null and v_existing.inspection_id <> v_insp.id then
      raise exception using errcode = 'P0001', message = 'A value on this form changed inspection — reload and try again.';
    end if;

    if nullif(v ->> 'drop_down_option_id', '') is not null and not exists (
      select 1 from public.inspection_drop_down_option o
      where o.id = (v ->> 'drop_down_option_id')::uuid and o.inspection_id = v_insp.id
    ) then
      raise exception using errcode = 'P0001',
        message = format('The option chosen for "%s" no longer exists.', v_insp.name);
    end if;

    for img in select value from jsonb_array_elements(coalesce(v -> 'images', '[]'::jsonb))
    loop
      if nullif(img ->> 'id', '') is not null then
        if not exists (
          select 1 from public.inspection_image i
          where i.id = (img ->> 'id')::uuid and i.inspection_value_id = v_value_id
        ) then
          raise exception using errcode = 'P0001', message = 'A photo on this form no longer exists — reload and try again.';
        end if;
      elsif split_part(coalesce(img ->> 'storage_path', ''), '/', 1) <> v_uid::text
        or (nullif(img ->> 'thumbnail_path', '') is not null
            and split_part(img ->> 'thumbnail_path', '/', 1) <> v_uid::text)
        or coalesce(img ->> 'mime_type', '') not like 'image/%' then
        raise exception using errcode = '42501', message = 'You can only attach photos you uploaded yourself.';
      end if;
    end loop;

    v_is_current := case
      when v_existing.id is not null and not v_existing.is_current then false
      else coalesce((v ->> 'is_current')::boolean, true)
    end;

    -- Send to admin: a reading already with the admin, saved again unchanged.
    v_keep_review := coalesce(
      v_existing.id is not null
        and v_insp.value_type = 'CUMULATIVE_VALUE'
        and v_existing.review_status is not null
        and v_existing.decimal_value = coalesce(nullif(v ->> 'decimal_value', '')::numeric, 0),
      false);

    v_values := v_values || jsonb_build_object(
      'id', v_value_id,
      'inspection_id', v_insp.id,
      'value_type', v_insp.value_type,
      'is_new', v_existing.id is null,
      'is_current', v_is_current,
      'keep_review', v_keep_review,
      'text_value', coalesce(v ->> 'text_value', ''),
      'decimal_value', case
        when v_existing.id is not null and not v_existing.is_current then v_existing.decimal_value
        else coalesce(nullif(v ->> 'decimal_value', '')::numeric, 0)
      end,
      'date_value', nullif(v ->> 'date_value', ''),
      'drop_down_option_id', nullif(v ->> 'drop_down_option_id', ''),
      'images', coalesce(v -> 'images', '[]'::jsonb)
    );
  end loop;

  -- --------------------------------------------------------------------------
  -- §3 Validation. Every value is validated, even after one has failed, so
  -- all messages and side effects happen in one Save (§3.1).
  -- --------------------------------------------------------------------------
  for v in select value from jsonb_array_elements(v_values)
  loop
    v_ok := true;
    select * into v_insp from public.inspection where id = (v ->> 'inspection_id')::uuid;
    v_dec := (v ->> 'decimal_value')::numeric;
    v_image_count := jsonb_array_length(v -> 'images');

    -- A. Answer present / monotonic — only when the Inspection is required.
    if v_insp.is_required then
      if v_insp.value_type = 'DROP_DOWN' and v ->> 'drop_down_option_id' is null then
        v_ok := false;                                                            -- A1
        v_messages := v_messages || jsonb_build_object(
          'kind', 'field', 'value_id', v ->> 'id', 'field', 'drop_down_option_id', 'message', 'Required');
      elsif v_insp.value_type = 'DATETIME' and v ->> 'date_value' is null then
        v_ok := false;                                                            -- A2 (V1)
        v_messages := v_messages || jsonb_build_object(
          'kind', 'field', 'value_id', v ->> 'id', 'field', 'date_value', 'message', 'Required');
      elsif v_insp.value_type = 'TEXT' and v ->> 'text_value' = '' then
        v_ok := false;                                                            -- A3 (V1)
        v_messages := v_messages || jsonb_build_object(
          'kind', 'field', 'value_id', v ->> 'id', 'field', 'text_value', 'message', 'Required');
      elsif v_insp.value_type = 'CUMULATIVE_VALUE' and not (v ->> 'keep_review')::boolean then
        v_latest := null;
        if v_captured_at is not null then
          -- Offline capture: compare only with readings captured before this
          -- one (another inspector's later, higher reading may already be in
          -- the store: "overtaken meter reading: accept it"), the latest
          -- accepted one. This activity's own earlier reading doesn't count.
          select pv.decimal_value into v_latest
          from public.inspection_value pv
          join public.inspection_activity pa on pa.id = pv.inspection_activity_id
          where pv.inspection_id = v_insp.id
            and pa.asset_id = v_asset_id
            and pv.is_current
            and public.is_accepted_reading(pv.review_status)
            and pa.inspection_date < v_captured_at
            and pa.id is distinct from coalesce(v_id, v_new_id)
          order by pa.inspection_date desc, pa.legacy_uid desc
          limit 1;
        end if;
        if v_latest is null then
          select latest_value into v_latest
          from public.inspection_cumulative_value
          where inspection_id = v_insp.id and asset_id = v_asset_id;
        end if;
        v_latest := coalesce(v_latest, 0);
        if not (v_dec >= v_latest) then
          if v_send_to_admin then
            -- Send to admin: saved, and held for an admin.
            v_reviews := v_reviews || jsonb_build_object(v ->> 'id', v_latest);
          else
            v_ok := false;                                                        -- A5
            v_messages := v_messages || jsonb_build_object(
              'kind', 'field', 'value_id', v ->> 'id', 'field', 'decimal_value',
              'code', 'cumulative_lower',
              'message', 'Must be >= to previous value of ' || public.format_inspection_number(v_latest));
          end if;
        end if;
      end if;
      -- A4 (DECIMAL_VALUE "Required") never fires: the value defaults to 0.
    end if;

    -- B. Inspection-level minimum images (every type, required or not).
    if v_image_count < v_insp.nr_of_images_required then
      v_ok := false;                                                              -- B1
      v_messages := v_messages || jsonb_build_object(
        'kind', 'popup', 'value_id', v ->> 'id',
        'message', v_insp.name || E' Image Required.\n' || v_image_count
          || ' were taken but ' || v_insp.nr_of_images_required || ' are required.');
    end if;

    if v_ok then
      -- C. Grading-driven requirements.
      v_req := 0;
      if v_insp.value_type = 'DROP_DOWN' then
        v_req := v_insp.nr_of_images_required;                                    -- C1 [AS-IS]
      elsif v_insp.value_type = 'DECIMAL_VALUE' then
        v_rule := null;
        select * into v_rule
        from public.inspection_rule
        where inspection_id = v_insp.id
          and lower_limit <= v_dec
          and v_dec < upper_limit
        order by legacy_uid
        limit 1;

        if (v ->> 'is_current')::boolean then
          if v_rule.id is not null then                                           -- (C2: no rule, valid)
            v_fb := null;
            select * into v_fb from public.feedback where inspection_rule_id = v_rule.id;
            if v_fb.id is null then
              v_req := v_rule.nr_of_images_required;                              -- C3
            else
              -- attempts(v): every value for this Inspection on the form, plus
              -- retries created earlier in this same Save.
              select count(*) into v_attempts
              from jsonb_array_elements(v_values) e
              where e ->> 'inspection_id' = v_insp.id::text;
              v_attempts := v_attempts + coalesce((v_retry_counts ->> v_insp.id::text)::integer, 0);

              if v_attempts <= v_fb.max_nr_of_retries then                        -- C4: force a retry
                v_ok := false;
                v_retries := v_retries || jsonb_build_object(
                  'superseded_id', v ->> 'id',
                  'new_id', gen_random_uuid(),
                  'inspection_id', v_insp.id);
                v_retry_counts := v_retry_counts || jsonb_build_object(
                  v_insp.id::text, coalesce((v_retry_counts ->> v_insp.id::text)::integer, 0) + 1);
                v_messages := v_messages || jsonb_build_object(
                  'kind', 'popup', 'value_id', v ->> 'id', 'message', v_fb.feedback);
              elsif v_fb.auto_create_incident then                                -- C5: accepted
                -- Committed now, even if this Save fails [AS-IS, V6]. No
                -- validation and no email (§3.4).
                perform set_config('aquafix.skip_incident_notifications', 'on', true);
                insert into public.incident (location_id, incident_type_id, comment, status, incident_date)
                values (
                  v_asset.location_id,
                  v_fb.incident_type_id,
                  'Auto Created Incident: ' || v_asset.name || ' ' || v_insp.name
                    || ' is ' || public.format_inspection_number(v_dec),
                  'new',
                  coalesce(v_captured_at, now())                         -- offline capture
                );
              end if;
            end if;
          end if;
        else
          v_req := coalesce(v_rule.nr_of_images_required, 0);                     -- C6 (V8)
        end if;
      end if;
      -- C7: CUMULATIVE_VALUE, DATETIME and TEXT have no grading requirements.

      -- D. Grading-driven images.
      if v_ok and v_image_count < v_req then
        v_ok := false;                                                            -- D1
        v_messages := v_messages || jsonb_build_object(
          'kind', 'popup', 'value_id', v ->> 'id',
          'message', v_insp.name || E' Image Required due to Grading!\n' || v_image_count
            || ' were taken but ' || v_req || ' are required.');
      end if;
    end if;

    v_valid := v_valid and v_ok;
  end loop;

  if not v_valid then
    -- Offline capture: stored too, so a resend doesn't auto-create the
    -- incident (C5) a second time.
    return public.client_command_store(v_command_id, 'save_inspection_activity',
      jsonb_build_object('ok', false, 'messages', v_messages, 'retries', v_retries));
  end if;

  -- --------------------------------------------------------------------------
  -- §2 Save: the activity, then each value with its display value, grading,
  -- photos and cumulative reading.
  -- --------------------------------------------------------------------------
  if v_id is null then
    -- Offline capture: the phone's id and capture time when given.
    insert into public.inspection_activity (id, asset_id, instruction_id, inspection_date, created_by, updated_by)
    values (coalesce(v_new_id, gen_random_uuid()), v_asset_id, v_instruction_id,
            coalesce(v_captured_at, now()), v_uid, v_uid)
    returning * into v_activity;
    v_id := v_activity.id;
  else
    -- Offline capture: an edit captured at a given time takes that time.
    update public.inspection_activity
    set updated_by = v_uid,
        inspection_date = coalesce(v_captured_at, inspection_date)
    where id = v_id
    returning * into v_activity;
  end if;

  -- The cumulative-store audit attributes its changes to this activity.
  perform set_config('aquafix.inspection_activity_id', v_id::text, true);

  for v in select value from jsonb_array_elements(v_values)
  loop
    v_order := v_order + 1;
    v_value_id := (v ->> 'id')::uuid;
    select * into v_insp from public.inspection where id = (v ->> 'inspection_id')::uuid;
    v_dec := (v ->> 'decimal_value')::numeric;

    -- §4 Grading of the value. Other types return null and leave the value's
    -- grading unchanged.
    v_grading_id := null;
    v_option := null;
    if v ->> 'drop_down_option_id' is not null then
      select * into v_option from public.inspection_drop_down_option
      where id = (v ->> 'drop_down_option_id')::uuid;
    end if;
    if v_insp.value_type = 'DROP_DOWN' then
      v_grading_id := v_option.grading_id;
    elsif v_insp.value_type = 'DECIMAL_VALUE' then
      select grading_id into v_grading_id
      from public.inspection_rule
      where inspection_id = v_insp.id
        and lower_limit <= v_dec
        and v_dec < upper_limit
      order by legacy_uid
      limit 1;
    end if;
    if v_grading_id is not null then
      -- Superseded values count too [AS-IS, V7].
      v_gradings := v_gradings || v_grading_id;
    end if;

    -- §5.1 Display value.
    v_display := case v_insp.value_type
      when 'CUMULATIVE_VALUE' then public.format_inspection_number(round(v_dec, 2))
      when 'DECIMAL_VALUE' then public.format_inspection_number(round(v_dec, 2))
      when 'DATETIME' then coalesce(
        to_char(((v ->> 'date_value')::timestamptz) at time zone v_tz, 'DD Mon YYYY, HH24:MI'), '')
      when 'DROP_DOWN' then coalesce(v_option.name, '')
      when 'TEXT' then v ->> 'text_value'
    end;

    insert into public.inspection_value (
      id, inspection_activity_id, inspection_id, inspection_drop_down_option_id, grading_id,
      text_value, decimal_value, date_value, display_value, is_current, sort_order
    ) values (
      v_value_id, v_id, v_insp.id, (v ->> 'drop_down_option_id')::uuid, v_grading_id,
      v ->> 'text_value', v_dec, (v ->> 'date_value')::timestamptz, left(v_display, 200),
      (v ->> 'is_current')::boolean, v_order
    )
    on conflict (id) do update set
      inspection_drop_down_option_id = excluded.inspection_drop_down_option_id,
      grading_id = case
        when v_insp.value_type in ('DROP_DOWN', 'DECIMAL_VALUE') then excluded.grading_id
        else public.inspection_value.grading_id
      end,
      text_value = excluded.text_value,
      decimal_value = excluded.decimal_value,
      date_value = excluded.date_value,
      display_value = excluded.display_value,
      is_current = excluded.is_current,
      sort_order = excluded.sort_order;

    -- Photos removed from the value, then new ones.
    select coalesce(array_agg((e ->> 'id')::uuid), '{}')
    into v_keep
    from jsonb_array_elements(v -> 'images') e
    where nullif(e ->> 'id', '') is not null;

    with d as (
      delete from public.inspection_image
      where inspection_value_id = v_value_id and id <> all (v_keep)
      returning storage_path, thumbnail_path
    )
    select coalesce(array_agg(x.p) filter (where x.p is not null), '{}')
    into v_paths
    from d
    cross join lateral unnest(array[d.storage_path, d.thumbnail_path]) as x(p);
    v_removed := v_removed || v_paths;

    insert into public.inspection_image (
      inspection_value_id, storage_path, thumbnail_path, mime_type, size_bytes, created_by
    )
    select v_value_id, x.storage_path, x.thumbnail_path, x.mime_type, x.size_bytes, v_uid
    from jsonb_to_recordset(v -> 'images') as x(
      id uuid, storage_path text, thumbnail_path text, mime_type text, size_bytes bigint
    )
    where x.id is null;

    if v_insp.value_type = 'CUMULATIVE_VALUE' then
      if v_reviews ? (v ->> 'id') then
        -- Send to admin: held for an admin; the store doesn't move.
        insert into public.inspection_cumulative_review (
          inspection_value_id, inspection_activity_id, inspection_id, asset_id,
          previous_value, submitted_value, sent_at, sent_by
        ) values (
          v_value_id, v_id, v_insp.id, v_asset_id,
          (v_reviews ->> (v ->> 'id'))::numeric, v_dec, coalesce(v_captured_at, now()), v_uid
        )
        on conflict (inspection_value_id) do update set
          status = 'pending',
          previous_value = excluded.previous_value,
          submitted_value = excluded.submitted_value,
          approved_value = null,
          admin_comment = '',
          sent_at = excluded.sent_at,
          sent_by = excluded.sent_by,
          processed_at = null,
          processed_by = null;
        v_sent := v_sent + 1;
      elsif (v ->> 'keep_review')::boolean then
        -- Already with the admin and unchanged: the store is theirs to move.
        null;
      else
        -- A reading that now passes no longer needs the admin.
        delete from public.inspection_cumulative_review where inspection_value_id = v_value_id;

        -- §5.2 Cumulative store. Offline capture: the store only moves
        -- forward, and not at all when a reading captured later has already
        -- been accepted, so an older reading that uploads late never
        -- replaces a newer one. Without captured_at (the PWA) it is
        -- unchanged: the reading replaces the store, so a not-required meter
        -- can still go down (golden test T11 [AS-IS]).
        if v_captured_at is null or not exists (
          select 1
          from public.inspection_value lv
          join public.inspection_activity la on la.id = lv.inspection_activity_id
          where lv.inspection_id = v_insp.id
            and la.asset_id = v_asset_id
            and lv.is_current
            and public.is_accepted_reading(lv.review_status)
            and la.id <> v_id
            and la.inspection_date > v_captured_at
        ) then
          insert into public.inspection_cumulative_value (inspection_id, asset_id, latest_value)
          values (v_insp.id, v_asset_id, v_dec)
          on conflict (inspection_id, asset_id) do update
            set latest_value = case
              when v_captured_at is null then excluded.latest_value
              else greatest(public.inspection_cumulative_value.latest_value, excluded.latest_value)
            end;
        end if;
      end if;
    end if;
  end loop;

  -- §4 Activity grading: the value grading with the highest priority number
  -- (the one lowest in the admin's Grading list).
  update public.inspection_activity a
  set grading_id = (
    select g.id
    from public.grading g
    where g.id = any (v_gradings)
    order by g.priority desc, g.legacy_uid
    limit 1
  )
  where a.id = v_id;

  -- §5.3 Instruction progress (status and counts follow by trigger).
  if v_instruction_id is not null then
    update public.instruction_asset_allocation
    set is_completed = true
    where instruction_id = v_instruction_id
      and asset_id = v_asset_id
      and not is_completed;
  end if;

  -- §5.4. Only moves forward, so a late upload of an older capture (or an
  -- edit of an earlier activity) never moves it back. greatest() ignores a
  -- null (never inspected).
  update public.asset
  set last_inspection_date = greatest(last_inspection_date, v_activity.inspection_date)
  where id = v_asset_id;

  return public.client_command_store(v_command_id, 'save_inspection_activity', jsonb_build_object(
    'ok', true,
    'id', v_id,
    'legacy_uid', v_activity.legacy_uid,
    'removed_paths', to_jsonb(v_removed),
    'sent_to_admin', v_sent
  ));
end;
$$;

revoke execute on function public.save_inspection_activity(jsonb) from public, anon;
grant execute on function public.save_inspection_activity(jsonb) to authenticated;

-- ============================================================================
-- process_cumulative_review — Work → Sent to admin, admins only.
--
--   p_approve  true: the reading is accepted. p_value corrects it (null keeps
--              the reading on the inspection); a correction updates the
--              value and its display value. The cumulative store takes the
--              accepted reading unless a reading captured after it has
--              already been accepted (that one is already in the store).
--              false: rejected. The reading stays on the inspection, marked
--              rejected; the store is left as it is.
--   p_comment  the admin's note, shown with the review.
-- Returns { status, store_updated }.
-- ============================================================================
create function public.process_cumulative_review(
  p_review_id uuid,
  p_approve boolean,
  p_value numeric default null,
  p_comment text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_review public.inspection_cumulative_review;
  v_value public.inspection_value;
  v_activity public.inspection_activity;
  v_reading numeric;
  v_store_updated boolean := false;
begin
  if not public.is_inspection_admin() then
    raise exception using errcode = '42501', message = 'Only admins can process readings sent to admin.';
  end if;
  if p_approve is null then
    raise exception using errcode = 'P0001', message = 'Choose approve or reject.';
  end if;

  select * into v_review from public.inspection_cumulative_review where id = p_review_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'That reading is no longer waiting for an admin.';
  end if;
  if v_review.status <> 'pending' then
    raise exception using errcode = 'P0001', message = 'That reading has already been processed.';
  end if;

  select * into v_value from public.inspection_value where id = v_review.inspection_value_id for update;
  select * into v_activity from public.inspection_activity where id = v_review.inspection_activity_id;

  if not p_approve then
    update public.inspection_cumulative_review
    set status = 'rejected',
        admin_comment = coalesce(btrim(p_comment), ''),
        processed_at = now(),
        processed_by = auth.uid()
    where id = v_review.id;
    return jsonb_build_object('status', 'rejected', 'store_updated', false);
  end if;

  v_reading := coalesce(p_value, v_value.decimal_value);
  -- numeric accepts NaN and ±Infinity; a meter reading is neither.
  if not (v_reading > '-Infinity'::numeric and v_reading < 'Infinity'::numeric) then
    raise exception using errcode = 'P0001', message = 'Enter a number.';
  end if;

  if v_reading is distinct from v_value.decimal_value then
    update public.inspection_value
    set decimal_value = v_reading,
        display_value = left(public.format_inspection_number(round(v_reading, 2)), 200)
    where id = v_value.id;
    update public.inspection_activity set updated_by = auth.uid() where id = v_activity.id;
  end if;

  update public.inspection_cumulative_review
  set status = 'approved',
      approved_value = v_reading,
      admin_comment = coalesce(btrim(p_comment), ''),
      processed_at = now(),
      processed_by = auth.uid()
  where id = v_review.id;

  -- The store takes the reading unless a later accepted one is there.
  if not exists (
    select 1
    from public.inspection_value lv
    join public.inspection_activity la on la.id = lv.inspection_activity_id
    where lv.inspection_id = v_review.inspection_id
      and la.asset_id = v_review.asset_id
      and lv.is_current
      and lv.id <> v_value.id
      and public.is_accepted_reading(lv.review_status)
      and (la.inspection_date, la.legacy_uid) > (v_activity.inspection_date, v_activity.legacy_uid)
  ) then
    -- The cumulative-store audit attributes the change to the inspection.
    perform set_config('aquafix.inspection_activity_id', v_activity.id::text, true);
    insert into public.inspection_cumulative_value (inspection_id, asset_id, latest_value)
    values (v_review.inspection_id, v_review.asset_id, v_reading)
    on conflict (inspection_id, asset_id) do update set latest_value = excluded.latest_value;
    v_store_updated := true;
  end if;

  return jsonb_build_object('status', 'approved', 'store_updated', v_store_updated);
end;
$$;

revoke execute on function public.process_cumulative_review(uuid, boolean, numeric, text) from public, anon;
grant execute on function public.process_cumulative_review(uuid, boolean, numeric, text) to authenticated;

-- ============================================================================
-- update_inspection_value — as in 20261019120000_inspection_value_edit.sql,
-- except for the cumulative store: a reading waiting for an admin, or
-- rejected, doesn't move it, and doesn't count as a later reading that
-- stops an older one's correction from moving it. (Approve a reading sent to
-- admin in Work → Sent to admin.)
-- ============================================================================
create or replace function public.update_inspection_value(p_value_id uuid, p_value jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_value public.inspection_value;
  v_activity public.inspection_activity;
  v_insp public.inspection;
  v_option public.inspection_drop_down_option;
  v_option_id uuid;
  v_text text;
  v_dec numeric;
  v_date timestamptz;
  v_grading_id uuid;
  v_display text;
  v_tz text := public.app_time_zone();
begin
  if not public.is_inspection_admin() then
    raise exception using errcode = '42501', message = 'Only admins can edit inspection values.';
  end if;

  select * into v_value from public.inspection_value where id = p_value_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'That inspection value no longer exists.';
  end if;
  select * into v_activity from public.inspection_activity where id = v_value.inspection_activity_id for update;
  select * into v_insp from public.inspection where id = v_value.inspection_id;

  v_option_id := v_value.inspection_drop_down_option_id;
  v_text := v_value.text_value;
  v_dec := v_value.decimal_value;
  v_date := v_value.date_value;
  v_grading_id := v_value.grading_id;

  case v_insp.value_type
    when 'DROP_DOWN' then
      v_option_id := nullif(p_value ->> 'drop_down_option_id', '')::uuid;
      if v_option_id is not null then
        select * into v_option from public.inspection_drop_down_option
        where id = v_option_id and inspection_id = v_insp.id;
        if not found then
          raise exception using errcode = 'P0001',
            message = format('The option chosen for "%s" no longer exists.', v_insp.name);
        end if;
      elsif v_insp.is_required then
        raise exception using errcode = 'P0001', message = format('"%s" is required.', v_insp.name);
      end if;
      v_grading_id := v_option.grading_id;
      v_display := coalesce(v_option.name, '');
    when 'DATETIME' then
      v_date := nullif(p_value ->> 'date_value', '')::timestamptz;
      if v_date is null and v_insp.is_required then
        raise exception using errcode = 'P0001', message = format('"%s" is required.', v_insp.name);
      end if;
      v_display := coalesce(to_char(v_date at time zone v_tz, 'DD Mon YYYY, HH24:MI'), '');
    when 'TEXT' then
      v_text := coalesce(p_value ->> 'text_value', '');
      if btrim(v_text) = '' and v_insp.is_required then
        raise exception using errcode = 'P0001', message = format('"%s" is required.', v_insp.name);
      end if;
      v_display := v_text;
    else
      -- DECIMAL_VALUE, CUMULATIVE_VALUE
      v_dec := nullif(p_value ->> 'decimal_value', '')::numeric;
      if v_dec is null then
        raise exception using errcode = 'P0001', message = 'Enter a number.';
      end if;
      v_display := public.format_inspection_number(round(v_dec, 2));
      if v_insp.value_type = 'DECIMAL_VALUE' then
        select grading_id into v_grading_id
        from public.inspection_rule
        where inspection_id = v_insp.id
          and lower_limit <= v_dec
          and v_dec < upper_limit
        order by legacy_uid
        limit 1;
      end if;
  end case;

  update public.inspection_value
  set inspection_drop_down_option_id = v_option_id,
      grading_id = v_grading_id,
      text_value = v_text,
      decimal_value = v_dec,
      date_value = v_date,
      display_value = left(v_display, 200)
  where id = p_value_id;

  -- §4 Activity grading.
  update public.inspection_activity a
  set grading_id = (
        select g.id
        from public.inspection_value iv
        join public.grading g on g.id = iv.grading_id
        where iv.inspection_activity_id = a.id
        order by g.priority desc, g.legacy_uid
        limit 1
      ),
      updated_by = auth.uid()
  where a.id = v_activity.id;

  -- §5.2 Cumulative store, from the asset's latest accepted current reading
  -- only.
  if v_insp.value_type = 'CUMULATIVE_VALUE' and v_value.is_current
    and public.is_accepted_reading(v_value.review_status)
    and not exists (
      select 1
      from public.inspection_value iv
      join public.inspection_activity ia on ia.id = iv.inspection_activity_id
      where iv.inspection_id = v_insp.id
        and iv.is_current
        and public.is_accepted_reading(iv.review_status)
        and ia.asset_id = v_activity.asset_id
        and (ia.inspection_date, ia.legacy_uid) > (v_activity.inspection_date, v_activity.legacy_uid)
    ) then
    perform set_config('aquafix.inspection_activity_id', v_activity.id::text, true);
    insert into public.inspection_cumulative_value (inspection_id, asset_id, latest_value)
    values (v_insp.id, v_activity.asset_id, v_dec)
    on conflict (inspection_id, asset_id) do update set latest_value = excluded.latest_value;
  end if;
end;
$$;

revoke execute on function public.update_inspection_value(uuid, jsonb) from public, anon;
grant execute on function public.update_inspection_value(uuid, jsonb) to authenticated;

-- ============================================================================
-- inspection_cumulative_review_grid — Work → Sent to admin.
-- Changed by is whoever last acted: the admin once processed, else the
-- inspector who sent it.
-- ============================================================================
create view public.inspection_cumulative_review_grid
with (security_invoker = true)
as
select
  r.id,
  r.reference,
  r.status,
  r.inspection_value_id,
  r.inspection_activity_id as activity_id,
  a.legacy_uid as activity_uid,
  a.inspection_date,
  r.asset_id,
  s.name as asset_name,
  s.code as asset_code,
  s.asset_type_id,
  t.name as asset_type_name,
  s.location_id,
  l.name as location_name,
  r.inspection_id,
  n.name as inspection_name,
  r.previous_value,
  r.submitted_value,
  r.approved_value,
  r.submitted_value - r.previous_value as difference,
  r.admin_comment,
  r.sent_at,
  r.sent_by,
  public.grid_user_name(r.sent_by) as sent_by_name,
  r.processed_at,
  r.processed_by,
  case when r.processed_by is not null then public.grid_user_name(r.processed_by) end as processed_by_name,
  (select count(*) from public.inspection_image m where m.inspection_value_id = r.inspection_value_id)::integer as image_count,
  r.updated_at as changed_at,
  coalesce(r.processed_by, r.sent_by) as changed_by,
  public.grid_user_name(coalesce(r.processed_by, r.sent_by)) as changed_by_name
from public.inspection_cumulative_review r
join public.inspection_activity a on a.id = r.inspection_activity_id
left join public.asset s on s.id = r.asset_id
left join public.asset_type t on t.id = s.asset_type_id
left join public.location l on l.id = s.location_id
left join public.inspection n on n.id = r.inspection_id;

grant select on public.inspection_cumulative_review_grid to authenticated;

-- ============================================================================
-- inspection_value_grid — as in 20261110150000_inspection_grids.sql, plus
-- review_status (the Values tab marks readings sent to admin).
-- ============================================================================
create or replace view public.inspection_value_grid
with (security_invoker = true)
as
select
  v.id,
  v.legacy_uid as uid,
  v.inspection_activity_id as activity_id,
  a.legacy_uid as activity_uid,
  a.inspection_date,
  s.name as asset_name,
  s.asset_type_id,
  t.name as asset_type_name,
  s.location_id,
  l.name as location_name,
  v.inspection_id,
  n.name as inspection_name,
  v.display_value,
  v.is_current,
  v.grading_id,
  g.name as grading_name,
  c.hex_colour as grading_colour,
  (select count(*) from public.inspection_image m where m.inspection_value_id = v.id)::integer as image_count,
  v.updated_at as changed_at,
  a.updated_by as changed_by,
  public.grid_user_name(a.updated_by) as changed_by_name,
  v.review_status
from public.inspection_value v
join public.inspection_activity a on a.id = v.inspection_activity_id
left join public.asset s on s.id = a.asset_id
left join public.asset_type t on t.id = s.asset_type_id
left join public.location l on l.id = s.location_id
left join public.inspection n on n.id = v.inspection_id
left join public.grading g on g.id = v.grading_id
left join public.colour_container c on c.id = g.colour_container_id;

grant select on public.inspection_value_grid to authenticated;
