-- ============================================================
-- Produlog — Share-link premium tier
-- shared_catalogs + SECURITY DEFINER RPCs.
--
-- SECURITY MODEL: anon clients can NEVER select this table. The
-- snapshot and password_hash must not be world-readable. All public
-- reads go through get_shared_catalog_meta / get_shared_catalog,
-- which enforce expiry + password and bump view_count. Owners manage
-- their own rows via standard RLS (list/revoke).
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

-- ────────────────────────────────────────────────────────────
-- Table
-- ────────────────────────────────────────────────────────────
create table if not exists shared_catalogs (
  id              text primary key,
  owner_id        uuid references auth.users(id) on delete cascade not null,
  team_id         uuid,
  title           text not null default 'Catalog',
  snapshot        jsonb not null,
  password_hash   text,
  expires_at      timestamptz,
  recipient_name  text,
  show_powered_by boolean not null default true,
  og_title        text,
  og_description  text,
  og_image        text,
  view_count      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_shared_catalogs_owner on shared_catalogs(owner_id);

alter table shared_catalogs enable row level security;

-- Owner-only policies. No anon/insert policy: inserts happen via the
-- SECURITY DEFINER publish RPC. Anon has zero direct access.
drop policy if exists "owner can read own shares"   on shared_catalogs;
drop policy if exists "owner can update own shares" on shared_catalogs;
drop policy if exists "owner can delete own shares" on shared_catalogs;

create policy "owner can read own shares"
  on shared_catalogs for select using (auth.uid() = owner_id);

create policy "owner can update own shares"
  on shared_catalogs for update using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "owner can delete own shares"
  on shared_catalogs for delete using (auth.uid() = owner_id);

-- ────────────────────────────────────────────────────────────
-- Publish (insert). Hashes the password server-side (bcrypt).
-- ────────────────────────────────────────────────────────────
create or replace function publish_shared_catalog(
  p_id text,
  p_team_id uuid,
  p_title text,
  p_snapshot jsonb,
  p_password text,
  p_expires_at timestamptz,
  p_recipient_name text,
  p_show_powered_by boolean,
  p_og_title text,
  p_og_description text,
  p_og_image text
) returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  insert into shared_catalogs (
    id, owner_id, team_id, title, snapshot, password_hash,
    expires_at, recipient_name, show_powered_by,
    og_title, og_description, og_image
  ) values (
    p_id, auth.uid(), p_team_id, coalesce(p_title, 'Catalog'), p_snapshot,
    case when p_password is not null and p_password <> ''
         then crypt(p_password, gen_salt('bf')) end,
    p_expires_at, p_recipient_name, coalesce(p_show_powered_by, true),
    p_og_title, p_og_description, p_og_image
  );
end;
$$;

-- ────────────────────────────────────────────────────────────
-- Update settings (owner only). NULL args keep existing values;
-- p_clear_password removes the password; p_snapshot re-publishes.
-- ────────────────────────────────────────────────────────────
create or replace function update_shared_catalog(
  p_id text,
  p_title text,
  p_password text,
  p_clear_password boolean,
  p_expires_at timestamptz,
  p_recipient_name text,
  p_show_powered_by boolean,
  p_og_title text,
  p_og_description text,
  p_og_image text,
  p_snapshot jsonb
) returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  update shared_catalogs set
    title           = coalesce(p_title, title),
    password_hash   = case
                        when p_clear_password then null
                        when p_password is not null and p_password <> ''
                          then crypt(p_password, gen_salt('bf'))
                        else password_hash end,
    expires_at      = p_expires_at,
    recipient_name  = p_recipient_name,
    show_powered_by = coalesce(p_show_powered_by, show_powered_by),
    og_title        = p_og_title,
    og_description  = p_og_description,
    og_image        = p_og_image,
    snapshot        = coalesce(p_snapshot, snapshot),
    updated_at      = now()
  where id = p_id and owner_id = auth.uid();
end;
$$;

-- ────────────────────────────────────────────────────────────
-- Public gate metadata — no snapshot, no view bump.
-- ────────────────────────────────────────────────────────────
create or replace function get_shared_catalog_meta(p_id text)
returns table (
  row_exists boolean,
  expired boolean,
  has_password boolean,
  title text,
  recipient_name text,
  show_powered_by boolean,
  og_title text,
  og_description text,
  og_image text
)
language plpgsql
security definer
set search_path = public
as $$
declare r shared_catalogs%rowtype;
begin
  select * into r from shared_catalogs where id = p_id;
  if not found then
    return query select false, false, false, null::text, null::text,
                        null::boolean, null::text, null::text, null::text;
    return;
  end if;
  return query select
    true,
    (r.expires_at is not null and r.expires_at < now()),
    (r.password_hash is not null),
    r.title, r.recipient_name, r.show_powered_by,
    r.og_title, r.og_description, r.og_image;
end;
$$;

-- ────────────────────────────────────────────────────────────
-- Public snapshot fetch — enforces expiry + password, bumps views.
-- Returns no rows on missing / expired / wrong password.
-- ────────────────────────────────────────────────────────────
create or replace function get_shared_catalog(p_id text, p_password text)
returns table (
  snapshot jsonb,
  title text,
  recipient_name text,
  show_powered_by boolean
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare r shared_catalogs%rowtype;
begin
  select * into r from shared_catalogs where id = p_id;
  if not found then return; end if;
  if r.expires_at is not null and r.expires_at < now() then return; end if;
  if r.password_hash is not null then
    if p_password is null or p_password = '' then return; end if;
    if r.password_hash <> crypt(p_password, r.password_hash) then return; end if;
  end if;

  update shared_catalogs set view_count = view_count + 1 where id = p_id;

  return query select r.snapshot, r.title, r.recipient_name, r.show_powered_by;
end;
$$;

-- ────────────────────────────────────────────────────────────
-- Grants
-- ────────────────────────────────────────────────────────────
-- Writes are authenticated-only. Supabase default-grants EXECUTE to anon
-- on creation, so revoke from BOTH public and anon explicitly (the
-- functions also guard internally via auth.uid(), this is defense-in-depth).
revoke all on function publish_shared_catalog(text,uuid,text,jsonb,text,timestamptz,text,boolean,text,text,text) from public, anon;
revoke all on function update_shared_catalog(text,text,text,boolean,timestamptz,text,boolean,text,text,text,jsonb) from public, anon;
grant execute on function publish_shared_catalog(text,uuid,text,jsonb,text,timestamptz,text,boolean,text,text,text) to authenticated;
grant execute on function update_shared_catalog(text,text,text,boolean,timestamptz,text,boolean,text,text,text,jsonb) to authenticated;

grant execute on function get_shared_catalog_meta(text) to anon, authenticated;
grant execute on function get_shared_catalog(text,text) to anon, authenticated;
