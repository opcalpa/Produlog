-- ============================================================
-- share_events: två nya händelser från delningsvyns läsarram
-- (kort `share-viewer-reads-like-a-catalog` + `share-owner-link-top-door`,
-- 2026-11-05).
--
--   pdf_download — mottagaren laddade ner PDF:en från raden överst.
--   door_click   — ägaren (?owner=1) klickade raden "Make your own version"
--                  överst och gick till Produlog med sin butik inläst.
--
-- Samma två spärrar som 20261104120000 öppnade (log_share_event-listan +
-- CHECK-villkoret): utan båda svarar RPC:n 200 och raden skrivs aldrig.
-- ============================================================

alter table public.share_events drop constraint if exists share_events_kind_check;
alter table public.share_events
  add constraint share_events_kind_check
  check (kind in ('open', 'page_view', 'badge_click', 'product_click', 'pdf_download', 'door_click'));

create or replace function public.log_share_event(
  p_id text, p_kind text, p_page integer, p_session text, p_target text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare r shared_catalogs%rowtype;
begin
  if p_kind not in ('open', 'page_view', 'badge_click', 'product_click', 'pdf_download', 'door_click') then return; end if;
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
