-- Kaisa Fas 3: minne + telemetri.
--
-- agent_memory: rättelser och preferenser per användare, KIND-FILTRERAT
-- (correction/preference) — läxan från Renofine: fel sorts minnen i prompten
-- gör modellen passiv, så bara dessa två sorter finns. Klienten skriver sina
-- egna rader (RLS auth.uid()); edge-funktionen läser med service-role och
-- injicerar de senaste i LLM-prompten.
--
-- agent_events: proposed/applied/dismissed/undone/corrected — grunden för att
-- se vad Kaisa faktiskt används till och var hon gissar fel.

create table if not exists public.agent_memory (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  kind text not null check (kind in ('correction', 'preference')),
  content text not null check (char_length(content) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists agent_memory_user_recent
  on public.agent_memory (user_id, created_at desc);
alter table public.agent_memory enable row level security;
create policy "agent_memory_own_rows" on public.agent_memory
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.agent_events (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  event text not null check (event in ('proposed', 'applied', 'dismissed', 'undone', 'corrected')),
  source text not null default 'rules' check (source in ('rules', 'llm')),
  action_type text,
  created_at timestamptz not null default now()
);
create index if not exists agent_events_created
  on public.agent_events (created_at);
alter table public.agent_events enable row level security;
create policy "agent_events_insert_own" on public.agent_events
  for insert to authenticated
  with check (auth.uid() = user_id);
