-- ============================================================
-- Produlog — share-link view analytics (fable-3).
--
-- PRIVACY MODEL (beslut 2026-07-23): vi spårar LÄNKEN, inte personen.
-- Inga cookies, ingen fingerprinting av tittaren. session_key är ett
-- slumpat per-flik-uuid så ägaren kan räkna "unika besök" utan att
-- någon identifieras. recipient_name är ägarens egen etikett på länken
-- (fanns redan i shared_catalogs).
--
-- SECURITY MODEL: anon skriver ENBART via log_share_event (SECURITY
-- DEFINER, validerar att länken finns + inte gått ut, flood-backstop).
-- Läsning: ägaren via RLS-select + get_share_stats-aggregat.
-- ============================================================

create table if not exists public.share_events (
  id          bigint generated always as identity primary key,
  share_id    text not null references public.shared_catalogs(id) on delete cascade,
  kind        text not null check (kind in ('open','page_view')),
  page        integer,
  session_key text,
  created_at  timestamptz not null default now()
);

create index if not exists idx_share_events_share
  on public.share_events (share_id, created_at desc);

alter table public.share_events enable row level security;

-- Ägaren läser event för sina egna länkar. Inga insert/update/delete-
-- policies: skrivning sker bara via RPC:n nedan.
drop policy if exists "owner reads own share events" on public.share_events;
create policy "owner reads own share events"
  on public.share_events for select using (
    exists (
      select 1 from public.shared_catalogs sc
      where sc.id = share_id and sc.owner_id = auth.uid()
    )
  );

-- ────────────────────────────────────────────────────────────
-- Anon-anropbar logger. Validerar länken, klipper session_key,
-- och stoppar flöden (max 50k event per länk).
-- ────────────────────────────────────────────────────────────
create or replace function public.log_share_event(
  p_id text, p_kind text, p_page integer, p_session text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare r shared_catalogs%rowtype;
begin
  if p_kind not in ('open','page_view') then return; end if;
  select * into r from shared_catalogs where id = p_id;
  if not found then return; end if;
  if r.expires_at is not null and r.expires_at < now() then return; end if;
  if (select count(*) from share_events where share_id = p_id) >= 50000 then return; end if;

  insert into share_events (share_id, kind, page, session_key)
  values (p_id, p_kind, p_page, left(coalesce(p_session, ''), 64));
end;
$$;

grant execute on function public.log_share_event(text,text,integer,text) to anon, authenticated;

-- ────────────────────────────────────────────────────────────
-- Ägar-aggregat: öppningar, unika besök, senast öppnad,
-- per-sida-visningar (jsonb-lista).
-- ────────────────────────────────────────────────────────────
create or replace function public.get_share_stats(p_id text)
returns table (opens bigint, sessions bigint, last_open timestamptz, pages jsonb)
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
       ) s);
end;
$$;

revoke all on function public.get_share_stats(text) from public, anon;
grant execute on function public.get_share_stats(text) to authenticated;
