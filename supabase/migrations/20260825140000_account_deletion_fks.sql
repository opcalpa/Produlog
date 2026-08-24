-- Kontoradering, lager 1: täpp till hålen i kopplingen mot auth.users.
--
-- ⚠️ RÄTTAD PREMISS. Första utkastet av den här migreringen påstod att INGEN
-- främmandenyckel pekade på auth.users och la därför på åtta stycken. Fel:
-- `information_schema.constraint_column_usage` visar inte korsschema-nycklar
-- mot `auth` (rollen saknar rättigheter där), så min inventering var blind.
-- pg_catalog visade sanningen — TRE fanns redan:
--   user_data.user_id        -> auth.users  CASCADE   ✅ fanns
--   team_members.user_id     -> auth.users  CASCADE   ✅ fanns
--   shared_catalogs.owner_id -> auth.users  CASCADE   ✅ fanns
--   teams.owner_id           -> auth.users  NO ACTION ✅ fanns (blockerar, vilket är rätt)
--   team_invitations.invited_by -> auth.users NO ACTION ✅ fanns
-- 🔑 LÄXA: fråga pg_catalog, inte information_schema, om främmandenycklar som
-- korsar ett schema man inte äger. information_schema ljuger genom utelämnande.
--
-- KVAR VAR bara de fyra tabellerna som tillkommit senare och aldrig fick någon
-- koppling alls. De hade blivit föräldralösa vid varje kontoradering: Kaisas
-- minne och assistenthistoriken innehåller användarens egen text, och
-- förbrukningsloggarna kopplar hennes id till hennes AI-användning. Att lämna
-- kvar dem efter en raderingsbegäran är precis det artikel 17 förbjuder.
--
-- Verifierat före migrering: 0 föräldralösa rader i samtliga fyra.

alter table public.agent_memory
  add constraint agent_memory_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;

alter table public.agent_events
  add constraint agent_events_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;

alter table public.agent_route_usage
  add constraint agent_route_usage_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;

alter table public.edge_fn_usage
  add constraint edge_fn_usage_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;

-- teams.owner_id och team_invitations.invited_by lämnas MEDVETET som NO ACTION.
--
-- Kedjan `user_data.team_id -> teams ON DELETE CASCADE` finns redan. Vore
-- teams.owner_id CASCADE mot auth.users skulle en radering av ÄGAREN radera
-- teamet — och därmed ALLA medlemmars kataloger, inte bara ägarens. NO ACTION
-- gör i stället att en rå radering (t.ex. direkt i Supabase-dashboarden)
-- FALLERAR i stället för att tyst förstöra andras arbete. Den avsedda vägen är
-- edge-funktionen delete-account, som tömmer team och inbjudningar i rätt
-- ordning efter att ha kontrollerat att inga andra medlemmar finns kvar.
