-- ============================================================
-- Migration 001 (Step 1 of 2) — Additive: prepare team scope
-- Run this FIRST, BEFORE deploying the new client code.
-- This step is non-breaking: existing clients continue working.
--
-- What it does:
--   1. Adds trigger so new teams auto-get their owner as admin member
--   2. Adds team_id column to user_data (nullable for now)
--   3. Backfills team_id by creating a "Min brand" team per existing user
--   4. Adds NEW unique constraint (team_id, store_key) alongside the
--      existing (user_id, store_key). Both hold because backfilled data
--      has 1:1 user↔team.
--   5. Keeps existing RLS policies unchanged (user_id-based).
--
-- After this step: old clients keep working normally. Run
-- 002_team_scope_finalize.sql only AFTER the new client is deployed
-- and you've verified it writes team_id correctly.
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. Trigger: auto-create admin team_member when a team is inserted
-- ────────────────────────────────────────────────────────────

create or replace function public.handle_new_team()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.team_members (team_id, user_id, role, accepted_at)
  values (new.id, new.owner_id, 'admin', now())
  on conflict (team_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_team_created on public.teams;
create trigger on_team_created
  after insert on public.teams
  for each row execute function public.handle_new_team();


-- ────────────────────────────────────────────────────────────
-- 2. Add team_id column to user_data (nullable for backfill window)
-- ────────────────────────────────────────────────────────────

alter table public.user_data
  add column if not exists team_id uuid references public.teams(id) on delete cascade;

create index if not exists idx_user_data_team_id on public.user_data(team_id);


-- ────────────────────────────────────────────────────────────
-- 3. Backfill: create default "Min brand" team per user with data
-- ────────────────────────────────────────────────────────────

do $$
declare
  u record;
  existing_team_id uuid;
  new_team_id uuid;
begin
  for u in (select distinct user_id from public.user_data where team_id is null) loop
    select id into existing_team_id
    from public.teams
    where owner_id = u.user_id
    order by created_at asc
    limit 1;

    if existing_team_id is not null then
      new_team_id := existing_team_id;
    else
      insert into public.teams (name, owner_id)
      values ('Min brand', u.user_id)
      returning id into new_team_id;
    end if;

    update public.user_data
    set team_id = new_team_id
    where user_id = u.user_id and team_id is null;
  end loop;
end $$;


-- ────────────────────────────────────────────────────────────
-- 4. Add NEW unique constraint alongside the old one
--    Old (user_id, store_key) and new (team_id, store_key) coexist
--    until step 2. Both hold for backfilled rows.
-- ────────────────────────────────────────────────────────────

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'user_data_team_id_store_key_key'
  ) then
    alter table public.user_data
      add constraint user_data_team_id_store_key_key unique (team_id, store_key);
  end if;
end $$;


-- ────────────────────────────────────────────────────────────
-- 5. Verify — run manually after this step
-- ────────────────────────────────────────────────────────────
-- Every user_data row should now have a team_id:
--   SELECT count(*) FILTER (WHERE team_id IS NULL) AS missing,
--          count(*) AS total
--   FROM user_data;
--
-- Each user should own exactly one team and be an admin member:
--   SELECT t.owner_id, t.id AS team_id, t.name, tm.role
--   FROM teams t
--   LEFT JOIN team_members tm ON tm.team_id = t.id AND tm.user_id = t.owner_id
--   ORDER BY t.owner_id;
