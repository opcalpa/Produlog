-- Kaisas LLM-router (Fas 1): cache + förbrukning för agent-route-edge-fn.
-- Båda tabellerna nås ENBART av edge-funktionen via service-role — RLS på
-- utan policies = klienter kommer aldrig åt dem direkt.

create table if not exists public.agent_route_cache (
  key text primary key,               -- PROMPT_VERSION + sha256(lang+text+kontext)
  response jsonb not null,            -- normaliserade proposals
  created_at timestamptz not null default now()
);
alter table public.agent_route_cache enable row level security;

create table if not exists public.agent_route_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists agent_route_usage_user_day
  on public.agent_route_usage (user_id, created_at);
create index if not exists agent_route_usage_created
  on public.agent_route_usage (created_at);
alter table public.agent_route_usage enable row level security;
