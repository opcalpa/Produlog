-- ============================================================
-- Gästens delningslänk (kort `adopt-guest-share-link`, Calles beslut
-- 2026-11-04: gästlänk utan konto · badgen alltid på · 1 länk per vecka).
--
-- Väg B: en gästrad har inget konto (owner_id null) utan en `guest_key`, en
-- slumpad nyckel som bara gästens webbläsare känner. Skrivs ENBART av
-- edge-funktionen create-guest-share (service role, IP-tak). Ingen ny RLS-
-- policy: ägarpolicyerna (auth.uid() = owner_id) matchar aldrig en gästrad,
-- och mottagaren läser som förut via get_shared_catalog(_meta).
--
-- När gästen skapar konto flyttar claim_guest_shares raderna till kontot.
-- ============================================================

alter table public.shared_catalogs alter column owner_id drop not null;
alter table public.shared_catalogs add column if not exists guest_key text;

alter table public.shared_catalogs drop constraint if exists shared_catalogs_owner_or_guest;
alter table public.shared_catalogs
  add constraint shared_catalogs_owner_or_guest
  check (owner_id is not null or guest_key is not null);

create index if not exists idx_shared_catalogs_guest_key
  on public.shared_catalogs (guest_key) where guest_key is not null;

-- Gästens kroke till kontot: "Katalogen har öppnats 3 gånger. Skapa ett konto
-- så ser du vilka sidor de tittade på." Bara öppningarna, bara med rätt nyckel.
create or replace function public.get_guest_share_opens(p_id text, p_guest_key text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_guest_key is null or length(p_guest_key) < 16 then return null; end if;
  if not exists (
    select 1 from shared_catalogs
    where id = p_id and owner_id is null and guest_key = p_guest_key
  ) then
    return null;
  end if;
  return (select count(*) from share_events e where e.share_id = p_id and e.kind = 'open');
end;
$$;

revoke all on function public.get_guest_share_opens(text, text) from public;
grant execute on function public.get_guest_share_opens(text, text) to anon, authenticated;

-- Kontot tar över gästens länkar. Länken lever vidare utan utgång (kontots
-- länkar har ingen standardutgång) och adressen ändras inte: den som redan
-- fått länken märker ingenting.
create or replace function public.claim_guest_shares(p_guest_key text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  if auth.uid() is null then return 0; end if;
  if p_guest_key is null or length(p_guest_key) < 16 then return 0; end if;
  update shared_catalogs
     set owner_id = auth.uid(), guest_key = null, expires_at = null, updated_at = now()
   where guest_key = p_guest_key and owner_id is null;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.claim_guest_shares(text) from public, anon;
grant execute on function public.claim_guest_shares(text) to authenticated;
