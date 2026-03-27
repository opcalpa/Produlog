-- Teams table
create table teams (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  created_at timestamptz default now(),
  owner_id uuid references auth.users(id) not null
);

-- Team members with roles
create table team_members (
  id uuid default gen_random_uuid() primary key,
  team_id uuid references teams(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  role text not null check (role in ('admin', 'catalog_access', 'table_editor')),
  invited_at timestamptz default now(),
  accepted_at timestamptz,
  unique(team_id, user_id)
);

-- Team invitations
create table team_invitations (
  id uuid default gen_random_uuid() primary key,
  team_id uuid references teams(id) on delete cascade not null,
  email text not null,
  role text not null check (role in ('admin', 'catalog_access', 'table_editor')),
  invited_by uuid references auth.users(id) not null,
  created_at timestamptz default now(),
  token text unique not null default encode(gen_random_bytes(32), 'hex')
);

-- RLS policies
alter table teams enable row level security;
alter table team_members enable row level security;
alter table team_invitations enable row level security;

-- Users can see teams they belong to
create policy "Users can view their teams" on teams
  for select using (
    id in (select team_id from team_members where user_id = auth.uid())
    or owner_id = auth.uid()
  );

-- Members can view other members of their teams
create policy "Members can view team members" on team_members
  for select using (
    team_id in (select team_id from team_members where user_id = auth.uid())
  );

-- Only admins can manage members
create policy "Admins can manage members" on team_members
  for all using (
    team_id in (
      select team_id from team_members
      where user_id = auth.uid() and role = 'admin'
    )
  );
