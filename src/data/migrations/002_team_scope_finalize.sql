-- ============================================================
-- Migration 002 (Step 2 of 2) — Finalize team scope
-- Run this AFTER the new client is deployed AND verified to:
--   - Write team_id on every upsert
--   - Filter by team_id on every select
--   - Use (team_id, store_key) as upsert onConflict target
--
-- If you run this before the client is deployed, old clients
-- will break because:
--   - Their upserts reference the now-dropped (user_id, store_key) constraint
--   - The new team-based RLS will still let them through (they're
--     members of their team) but the unique conflict will fail
--
-- Rollback: if something goes wrong, re-add the old constraint
-- and restore the old RLS policies. See the rollback block at the
-- bottom of this file (commented out).
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. Lock team_id as NOT NULL (all rows must be scoped to a team)
-- ────────────────────────────────────────────────────────────

alter table public.user_data
  alter column team_id set not null;


-- ────────────────────────────────────────────────────────────
-- 2. Drop the old unique constraint (user_id, store_key)
-- ────────────────────────────────────────────────────────────

alter table public.user_data
  drop constraint if exists user_data_user_id_store_key_key;


-- ────────────────────────────────────────────────────────────
-- 3. Replace RLS policies with team-membership checks
-- ────────────────────────────────────────────────────────────

drop policy if exists "Users can read own data"   on public.user_data;
drop policy if exists "Users can insert own data" on public.user_data;
drop policy if exists "Users can update own data" on public.user_data;
drop policy if exists "Users can delete own data" on public.user_data;
-- Defensive: older deploys named policies without "can"
drop policy if exists "Users read own data"   on public.user_data;
drop policy if exists "Users insert own data" on public.user_data;
drop policy if exists "Users update own data" on public.user_data;
drop policy if exists "Users delete own data" on public.user_data;

create policy "Team members can read data"
  on public.user_data for select
  using (
    team_id in (
      select team_id from public.team_members where user_id = auth.uid()
    )
  );

create policy "Team members can insert data"
  on public.user_data for insert
  with check (
    team_id in (
      select team_id from public.team_members where user_id = auth.uid()
    )
  );

create policy "Team members can update data"
  on public.user_data for update
  using (
    team_id in (
      select team_id from public.team_members where user_id = auth.uid()
    )
  )
  with check (
    team_id in (
      select team_id from public.team_members where user_id = auth.uid()
    )
  );

create policy "Team members can delete data"
  on public.user_data for delete
  using (
    team_id in (
      select team_id from public.team_members where user_id = auth.uid()
    )
  );


-- ────────────────────────────────────────────────────────────
-- 4. Verify
-- ────────────────────────────────────────────────────────────
-- Confirm RLS policies:
--   SELECT polname FROM pg_policy
--   WHERE polrelid = 'public.user_data'::regclass;
--
-- Confirm constraints:
--   SELECT conname FROM pg_constraint
--   WHERE conrelid = 'public.user_data'::regclass AND contype = 'u';


-- ────────────────────────────────────────────────────────────
-- ROLLBACK (uncomment and run if needed)
-- ────────────────────────────────────────────────────────────
-- alter table public.user_data alter column team_id drop not null;
--
-- alter table public.user_data
--   add constraint user_data_user_id_store_key_key unique (user_id, store_key);
--
-- drop policy if exists "Team members can read data"   on public.user_data;
-- drop policy if exists "Team members can insert data" on public.user_data;
-- drop policy if exists "Team members can update data" on public.user_data;
-- drop policy if exists "Team members can delete data" on public.user_data;
--
-- create policy "Users can read own data"
--   on public.user_data for select
--   using (auth.uid() = user_id);
-- create policy "Users can insert own data"
--   on public.user_data for insert
--   with check (auth.uid() = user_id);
-- create policy "Users can update own data"
--   on public.user_data for update
--   using (auth.uid() = user_id)
--   with check (auth.uid() = user_id);
-- create policy "Users can delete own data"
--   on public.user_data for delete
--   using (auth.uid() = user_id);
