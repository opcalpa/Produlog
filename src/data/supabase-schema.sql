-- ============================================================
-- Produlog — Complete Supabase Schema with Row Level Security
-- Run this in Supabase SQL Editor (Dashboard > SQL)
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. USER DATA (core table — stores all synced app state)
-- ────────────────────────────────────────────────────────────

create table if not exists user_data (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  store_key text not null,
  data jsonb not null default '{}',
  updated_at timestamptz default now(),
  unique(user_id, store_key)
);

-- Index for fast lookups by user
create index if not exists idx_user_data_user_id on user_data(user_id);

-- RLS: each user can only access their own data
alter table user_data enable row level security;

create policy "Users can read own data"
  on user_data for select
  using (auth.uid() = user_id);

create policy "Users can insert own data"
  on user_data for insert
  with check (auth.uid() = user_id);

create policy "Users can update own data"
  on user_data for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own data"
  on user_data for delete
  using (auth.uid() = user_id);


-- ────────────────────────────────────────────────────────────
-- 2. DEMO DATA (public read, only demo account writes)
-- ────────────────────────────────────────────────────────────

create table if not exists demo_data (
  id uuid default gen_random_uuid() primary key,
  store_key text unique not null,
  data jsonb not null default '{}',
  updated_at timestamptz default now()
);

alter table demo_data enable row level security;

-- Anyone can read demo data (including anonymous/unauthenticated)
create policy "Anyone can read demo data"
  on demo_data for select
  using (true);

-- Only the demo account can write demo data
-- Replace the UUID below with your demo@getprodulog.com user's auth.uid()
-- To find it: SELECT id FROM auth.users WHERE email = 'demo@getprodulog.com';
create policy "Only demo account can write demo data"
  on demo_data for insert
  with check (
    auth.uid() in (
      select id from auth.users where email = 'demo@getprodulog.com'
    )
  );

create policy "Only demo account can update demo data"
  on demo_data for update
  using (
    auth.uid() in (
      select id from auth.users where email = 'demo@getprodulog.com'
    )
  );


-- ────────────────────────────────────────────────────────────
-- 3. CONTACT MESSAGES (from landing page contact form)
-- ────────────────────────────────────────────────────────────

create table if not exists contact_messages (
  id uuid default gen_random_uuid() primary key,
  email text not null,
  message text not null,
  created_at timestamptz default now()
);

alter table contact_messages enable row level security;

-- Anyone can submit a contact message (including anonymous)
create policy "Anyone can submit contact message"
  on contact_messages for insert
  with check (true);

-- Only service_role (admin) can read messages — not exposed via anon key
-- (No SELECT policy = no one can read via client)


-- ────────────────────────────────────────────────────────────
-- 4. TEAMS (collaboration — future feature)
-- ────────────────────────────────────────────────────────────

create table if not exists teams (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  created_at timestamptz default now(),
  owner_id uuid references auth.users(id) not null
);

create table if not exists team_members (
  id uuid default gen_random_uuid() primary key,
  team_id uuid references teams(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  role text not null check (role in ('admin', 'catalog_access', 'table_editor')),
  invited_at timestamptz default now(),
  accepted_at timestamptz,
  unique(team_id, user_id)
);

create table if not exists team_invitations (
  id uuid default gen_random_uuid() primary key,
  team_id uuid references teams(id) on delete cascade not null,
  email text not null,
  role text not null check (role in ('admin', 'catalog_access', 'table_editor')),
  invited_by uuid references auth.users(id) not null,
  created_at timestamptz default now(),
  token text unique not null default encode(gen_random_bytes(32), 'hex')
);

alter table teams enable row level security;
alter table team_members enable row level security;
alter table team_invitations enable row level security;

create policy "Users can view their teams"
  on teams for select
  using (
    id in (select team_id from team_members where user_id = auth.uid())
    or owner_id = auth.uid()
  );

create policy "Owners can manage teams"
  on teams for all
  using (owner_id = auth.uid());

create policy "Members can view team members"
  on team_members for select
  using (
    team_id in (select team_id from team_members where user_id = auth.uid())
  );

create policy "Admins can manage members"
  on team_members for all
  using (
    team_id in (
      select team_id from team_members
      where user_id = auth.uid() and role = 'admin'
    )
  );

create policy "Users can view invitations to their email"
  on team_invitations for select
  using (
    email = (select email from auth.users where id = auth.uid())
    or invited_by = auth.uid()
    or team_id in (
      select team_id from team_members
      where user_id = auth.uid() and role = 'admin'
    )
  );

create policy "Admins can create invitations"
  on team_invitations for insert
  with check (
    team_id in (
      select team_id from team_members
      where user_id = auth.uid() and role = 'admin'
    )
  );


-- ────────────────────────────────────────────────────────────
-- 5. VERIFY SETUP
-- ────────────────────────────────────────────────────────────

-- Run these to confirm RLS is enabled:
-- SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';

-- Test that a user can only see their own data:
-- SET request.jwt.claims = '{"sub": "some-user-uuid"}';
-- SELECT * FROM user_data;  -- should only return that user's rows
