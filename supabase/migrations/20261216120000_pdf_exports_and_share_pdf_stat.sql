-- ============================================================
-- PDF:er räknas (kort `share-stats-pdf-downloads`, Calle 2026-12-16).
--
-- 1. get_share_stats får kolumnen pdf_downloads: mottagaren laddade ner
--    PDF:en från läsrummet. Händelsen loggas sedan 20261105220000 men
--    räknades aldrig ihop, så ägaren såg den inte.
-- 2. pdf_exports: en anonym rad per PDF som render-pdf tar ut, även när
--    den misslyckas. Samma integritetsmodell som share_events: vi räknar
--    uttaget, inte personen. Ingen IP, ingen cookie, inget användar-id,
--    bara om ett konto var inloggat. Utan den här tabellen syns en gäst
--    som tackat nej till mätning aldrig (felvakt varv 20).
--
-- SÄKERHET: anon skriver bara via log_pdf_export (SECURITY DEFINER, värden
-- klämda, golv 5000 rader per dygn mot utfyllnad). Ingen läser tabellen
-- utom service-rollen (felvakten via SQL); inga select-policies.
-- ============================================================

create table if not exists public.pdf_exports (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  source     text not null check (source in ('app', 'demo', 'share')),
  signed_in  boolean not null default false,
  ok         boolean not null,
  reason     text,
  bytes      integer,
  ms         integer
);

create index if not exists idx_pdf_exports_created on public.pdf_exports (created_at desc);

alter table public.pdf_exports enable row level security;

create or replace function public.log_pdf_export(
  p_source text, p_signed_in boolean, p_ok boolean, p_reason text, p_bytes integer, p_ms integer
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_source not in ('app', 'demo', 'share') then return; end if;
  if (select count(*) from pdf_exports where created_at > now() - interval '1 day') >= 5000 then return; end if;
  insert into pdf_exports (source, signed_in, ok, reason, bytes, ms)
  values (
    p_source, coalesce(p_signed_in, false), coalesce(p_ok, false),
    left(nullif(p_reason, ''), 40),
    greatest(0, least(coalesce(p_bytes, 0), 2000000000)),
    greatest(0, least(coalesce(p_ms, 0), 600000))
  );
end;
$$;

revoke all on function public.log_pdf_export(text, boolean, boolean, text, integer, integer) from public;
grant execute on function public.log_pdf_export(text, boolean, boolean, text, integer, integer) to anon, authenticated;

-- Statistiken får en kolumn till. Returtypen ändras, så funktionen byggs om.
drop function if exists public.get_share_stats(text);

create function public.get_share_stats(p_id text)
returns table (
  opens bigint, sessions bigint, last_open timestamptz, pages jsonb,
  badge_clicks bigint, product_clicks bigint, top_products jsonb,
  pdf_downloads bigint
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
       ) t),
    (select count(*) from share_events e where e.share_id = p_id and e.kind = 'pdf_download');
end;
$$;

revoke all on function public.get_share_stats(text) from public, anon;
grant execute on function public.get_share_stats(text) to authenticated;
