-- ============================================================
-- share_events: klicken som visar att en delad katalog leder någonstans
-- (kort `share-badge-click-never-recorded` + `share-product-links-to-shop`,
-- 2026-11-04).
--
-- MÄTT I PROD 2026-11-04: ShareViewer loggade `badge_click` sedan 2026-09-03,
-- men det föll på TVÅ spärrar som båda släppte bara 'open'/'page_view':
--   1. log_share_event: `if p_kind not in ('open','page_view') then return;`
--      (tyst retur, RPC:n svarar 200, klienten ser inget fel), och
--   2. CHECK-villkoret share_events_kind_check.
-- Prod hade 8 open + 7 page_view och noll klick. Båda öppnas här.
--
-- `target` = vart klicket gick (produktsidans host+sökväg, max 200 tecken).
-- Per LÄNK, aldrig per person: samma integritetsregel som resten av tabellen.
-- ============================================================

alter table public.share_events drop constraint if exists share_events_kind_check;
alter table public.share_events
  add constraint share_events_kind_check
  check (kind in ('open', 'page_view', 'badge_click', 'product_click'));

alter table public.share_events add column if not exists target text;

-- Ny signatur (femte argumentet `p_target`, default null). Den gamla med fyra
-- argument tas bort så PostgREST aldrig behöver välja mellan två överlagringar;
-- klienter som skickar fyra namngivna argument träffar den nya via defaulten.
drop function if exists public.log_share_event(text, text, integer, text);

create or replace function public.log_share_event(
  p_id text, p_kind text, p_page integer, p_session text, p_target text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare r shared_catalogs%rowtype;
begin
  if p_kind not in ('open', 'page_view', 'badge_click', 'product_click') then return; end if;
  select * into r from shared_catalogs where id = p_id;
  if not found then return; end if;
  if r.expires_at is not null and r.expires_at < now() then return; end if;
  if (select count(*) from share_events where share_id = p_id) >= 50000 then return; end if;

  insert into share_events (share_id, kind, page, session_key, target)
  values (
    p_id, p_kind, p_page, left(coalesce(p_session, ''), 64),
    case when p_kind = 'product_click' then left(nullif(p_target, ''), 200) else null end
  );
end;
$$;

revoke all on function public.log_share_event(text, text, integer, text, text) from public;
grant execute on function public.log_share_event(text, text, integer, text, text) to anon, authenticated;

-- Statistiken får tre kolumner. Returtypen ändras, så funktionen byggs om.
drop function if exists public.get_share_stats(text);

create function public.get_share_stats(p_id text)
returns table (
  opens bigint, sessions bigint, last_open timestamptz, pages jsonb,
  badge_clicks bigint, product_clicks bigint, top_products jsonb
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from shared_catalogs where id = p_id and owner_id = auth.uid()
  ) then
    return;
  end if;

  return query select
    (select count(*) from share_events e where e.share_id = p_id and e.kind = 'open'),
    (select count(distinct e.session_key) from share_events e
      where e.share_id = p_id and e.session_key <> ''),
    (select max(e.created_at) from share_events e where e.share_id = p_id and e.kind = 'open'),
    (select coalesce(jsonb_agg(jsonb_build_object('page', s.page, 'views', s.views) order by s.page), '[]'::jsonb)
       from (
         select e.page, count(*)::int as views
         from share_events e
         where e.share_id = p_id and e.kind = 'page_view' and e.page is not null
         group by e.page
       ) s),
    (select count(*) from share_events e where e.share_id = p_id and e.kind = 'badge_click'),
    (select count(*) from share_events e where e.share_id = p_id and e.kind = 'product_click'),
    (select coalesce(jsonb_agg(jsonb_build_object('target', t.target, 'clicks', t.clicks) order by t.clicks desc), '[]'::jsonb)
       from (
         select e.target, count(*)::int as clicks
         from share_events e
         where e.share_id = p_id and e.kind = 'product_click' and e.target is not null
         group by e.target
         order by count(*) desc
         limit 5
       ) t);
end;
$$;

revoke all on function public.get_share_stats(text) from public, anon;
grant execute on function public.get_share_stats(text) to authenticated;
