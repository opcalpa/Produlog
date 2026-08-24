-- Förbrukningsmätning för de betalda edge-funktionerna (analyze-image,
-- analyze-design, pixabay-search). Generaliserar mönstret från
-- agent_route_usage (20260709120000) med en fn-kolumn, så en ny betald
-- funktion inte kräver en ny tabell.
--
-- agent_route_usage lämnas ORÖRD — Kaisas router har sina egna tak och sin
-- egen historik, och att migrera den hade varit destruktivt utan vinst.
--
-- Tabellen nås ENBART av edge-funktionerna via service-role. RLS på utan
-- policies = klienter kommer aldrig åt den direkt.

create table if not exists public.edge_fn_usage (
  id bigint generated always as identity primary key,
  fn text not null,                   -- 'analyze-image' | 'analyze-design' | 'pixabay-search'
  user_id uuid not null,
  created_at timestamptz not null default now()
);

-- Täcker båda frågorna i checkUsage: per (fn, user, dygn) och per (fn, månad).
create index if not exists edge_fn_usage_fn_user_created
  on public.edge_fn_usage (fn, user_id, created_at);
create index if not exists edge_fn_usage_fn_created
  on public.edge_fn_usage (fn, created_at);

alter table public.edge_fn_usage enable row level security;
