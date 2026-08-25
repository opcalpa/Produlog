-- Gästlanans förbrukning kan inte bokföras i user_id-kolumnen.
--
-- 🔑 MÄTT I PROD, INTE HÄRLETT (2026-08-25): den första gästhämtningen lyckades
-- men bokfördes aldrig. Postgres-loggen sa varför:
--   insert or update on table "edge_fn_usage" violates foreign key constraint
--   "edge_fn_usage_user_id_fkey"                                  POST | 409
-- Tabellen fick `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE
-- CASCADE` i FK-migreringen 2026-08-25, och en gäst ÄR per definition ingen rad
-- i auth.users. recordUsage är fire-and-forget, så 409:an swaldes — och
-- checkUsage räknade därför alltid 0. Gästtaket var alltså TYST AVSTÄNGT,
-- exakt den klass av fel som kommentaren i checkUsage varnar för.
--
-- Varför inte bara droppa FK:n: den är vad som gör att en raderad användares
-- förbrukningshistorik försvinner med kontot (GDPR art. 17, kortet
-- readiness-account-deletion). Den ska vara kvar.
--
-- Lösningen är additiv: gäster får en EGEN kolumn utan främmandenyckel, och ett
-- villkor slår fast att exakt en av de två identiteterna är satt — så en rad
-- aldrig kan bli både och, eller ingendera (vilket hade gjort taket öppet igen,
-- fast tystare).

alter table public.edge_fn_usage alter column user_id drop not null;

alter table public.edge_fn_usage add column if not exists guest_key text;

-- Exakt EN identitet per rad. Utan det här villkoret hade en rad med båda
-- kolumnerna null räknats i ingens kvot — ett tak som ser satt ut men inte är det.
alter table public.edge_fn_usage
  drop constraint if exists edge_fn_usage_identity_ck;
alter table public.edge_fn_usage
  add constraint edge_fn_usage_identity_ck
  check (num_nonnulls(user_id, guest_key) = 1);

-- Speglar de befintliga indexen, fast för gästnyckeln: per (fn, gäst, dygn).
create index if not exists edge_fn_usage_fn_guest_created
  on public.edge_fn_usage (fn, guest_key, created_at);
