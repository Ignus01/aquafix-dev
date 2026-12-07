-- Mobile app releases: a system admin uploads a new AquaFix Capture APK in
-- Admin → System Settings → Mobile app, and phones offer to install it.
--
-- Flow:
--   1. The web page reads the APK's version name, version code and package
--      from its manifest, hashes it (SHA-256) and uploads it to the private
--      bucket `app-releases` (path `<version_code>/<uuid>.apk`).
--   2. publish_mobile_app_release() records it in mobile_app_release and
--      copies it into the one mobile_app_config row as the latest release.
--      "Require this version" also raises min_app_version, which blocks new
--      captures on older builds (20261104160000_mobile_app_config.sql).
--   3. mobile_app_config already syncs to every phone (reference_data stream,
--      `SELECT *`), so the new columns reach phones with no sync-config change.
--      A phone whose build has a lower version code offers the update, gets a
--      signed URL for latest_apk_path, checks the SHA-256 and opens Android's
--      installer.
--
-- Android only installs an update with a higher version code, signed with the
-- same key, so version codes must go up with every release.

-- ============================================================================
-- mobile_app_config: the latest release, as phones see it
-- ============================================================================
alter table public.mobile_app_config
  add column latest_version text
    constraint mobile_app_config_latest_version_format
    check (latest_version ~ '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'),
  add column latest_version_code integer,
  add column latest_apk_path text,
  add column latest_apk_sha256 text,
  add column latest_apk_size_bytes bigint,
  add column latest_release_notes text,
  add column latest_released_at timestamptz;

-- ============================================================================
-- mobile_app_release: every published APK
-- ============================================================================
create table public.mobile_app_release (
  id uuid primary key default gen_random_uuid(),
  version text not null
    constraint mobile_app_release_version_format
    check (version ~ '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'),
  version_code integer not null unique check (version_code > 0),
  storage_path text not null unique,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  size_bytes bigint not null check (size_bytes > 0),
  release_notes text,
  -- Publishing it also set min_app_version to this version.
  required boolean not null default false,
  published_at timestamptz not null default now(),
  published_by uuid references auth.users (id) on delete set null
);

alter table public.mobile_app_release enable row level security;
revoke all on public.mobile_app_release from anon, authenticated;
grant select on public.mobile_app_release to authenticated;

create policy mobile_app_release_select on public.mobile_app_release for select
  to authenticated
  using (public.has_masterdata_role(array['system_admin']::public.masterdata_role[]));

-- ============================================================================
-- Storage: private bucket `app-releases`
-- System admins upload and remove APKs. Any signed-in user with a capture
-- role may download them (the phone asks for a signed URL).
-- 300 MB: a universal release APK (four ABIs) is around 100 MB. The project's
-- global Storage upload limit also applies and may be lower.
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('app-releases', 'app-releases', false, 314572800, array['application/vnd.android.package-archive'])
on conflict (id) do nothing;

create policy app_releases_insert on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'app-releases'
    and public.has_masterdata_role(array['system_admin']::public.masterdata_role[])
  );

create policy app_releases_select on storage.objects for select
  to authenticated
  using (
    bucket_id = 'app-releases'
    and public.has_masterdata_role(array['system_admin', 'admin', 'user']::public.masterdata_role[])
  );

create policy app_releases_delete on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'app-releases'
    and public.has_masterdata_role(array['system_admin']::public.masterdata_role[])
  );

-- ============================================================================
-- get_mobile_app_config — the settings page's view of the one config row
-- (web users still can't select the table itself).
-- ============================================================================
create function public.get_mobile_app_config()
returns table (
  min_app_version text,
  latest_version text,
  latest_version_code integer,
  latest_released_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.require_system_admin();
  return query
    select c.min_app_version, c.latest_version, c.latest_version_code, c.latest_released_at
    from public.mobile_app_config c
    limit 1;
end;
$$;

revoke execute on function public.get_mobile_app_config() from public, anon;
grant execute on function public.get_mobile_app_config() to authenticated;

-- ============================================================================
-- publish_mobile_app_release
-- ============================================================================
create function public.publish_mobile_app_release(
  p_version text,
  p_version_code integer,
  p_storage_path text,
  p_sha256 text,
  p_size_bytes bigint,
  p_release_notes text,
  p_required boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cfg_id uuid;
  v_latest integer;
  v_id uuid;
  v_notes text := nullif(btrim(coalesce(p_release_notes, '')), '');
begin
  perform public.require_system_admin();

  if p_version is null or p_version !~ '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$' then
    raise exception using errcode = '22023', message = 'The version must look like 1.2.0.';
  end if;
  if p_version_code is null or p_version_code <= 0 then
    raise exception using errcode = '22023', message = 'The version code must be a positive number.';
  end if;

  -- Serialise publishes on the one config row.
  select id, latest_version_code into v_cfg_id, v_latest from public.mobile_app_config limit 1 for update;
  if v_latest is not null and p_version_code <= v_latest then
    raise exception using errcode = '22023', message = format(
      'This APK has version code %s, but the current release already has %s. Raise versionCode in mobile/app.config.ts and build again.',
      p_version_code, v_latest);
  end if;

  if not exists (select 1 from storage.objects o where o.bucket_id = 'app-releases' and o.name = p_storage_path) then
    raise exception using errcode = '22023', message = 'The uploaded APK could not be found. Upload it again.';
  end if;

  insert into public.mobile_app_release
    (version, version_code, storage_path, sha256, size_bytes, release_notes, required, published_by)
  values
    (p_version, p_version_code, p_storage_path, lower(p_sha256), p_size_bytes, v_notes, coalesce(p_required, false), auth.uid())
  returning id into v_id;

  update public.mobile_app_config
  set latest_version = p_version,
      latest_version_code = p_version_code,
      latest_apk_path = p_storage_path,
      latest_apk_sha256 = lower(p_sha256),
      latest_apk_size_bytes = p_size_bytes,
      latest_release_notes = v_notes,
      latest_released_at = now(),
      min_app_version = case when coalesce(p_required, false) then p_version else min_app_version end
  -- A WHERE clause is required: pg-safeupdate rejects bare UPDATEs from API roles.
  where id = v_cfg_id;

  return v_id;
end;
$$;

revoke execute on function public.publish_mobile_app_release(text, integer, text, text, bigint, text, boolean) from public, anon;
grant execute on function public.publish_mobile_app_release(text, integer, text, text, bigint, text, boolean) to authenticated;

-- ============================================================================
-- set_mobile_min_app_version — require a version after the fact (or relax it).
-- ============================================================================
create function public.set_mobile_min_app_version(p_version text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.require_system_admin();
  if p_version is null or p_version !~ '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$' then
    raise exception using errcode = '22023', message = 'The version must look like 1.2.0.';
  end if;
  update public.mobile_app_config set min_app_version = p_version where true;
end;
$$;

revoke execute on function public.set_mobile_min_app_version(text) from public, anon;
grant execute on function public.set_mobile_min_app_version(text) to authenticated;
