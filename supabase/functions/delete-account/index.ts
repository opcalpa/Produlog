import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { getCorsHeaders, jsonResponse } from "../_shared/cors.ts"
import { userIdFromAuth } from "../_shared/usage.ts"
import { planAccountDeletion, DELETION_ORDER } from "../_shared/deletionPlan.js"

// delete-account — self-service kontoradering (GDPR art. 17).
//
// VARFÖR DEN FINNS: radering gick tidigare bara via "mejla oss". Det är i sig
// lagligt — artikel 17 kräver inte självbetjäning — men användaren kunde inte
// utöva sin rätt i produkten, och det saknades ett utfört flöde att luta sig mot.
//
// ⚠️ Databasen var i BÄTTRE skick än jag först trodde: user_data, team_members
// och shared_catalogs hade redan CASCADE mot auth.users. Fyra tabellar saknade
// koppling helt (Kaisas minne, assistenthistorik, två förbrukningsloggar) —
// åtgärdat i migrering 20260825140000. teams och team_invitations är NO ACTION,
// alltså BLOCKERAR de en radering tills de är tömda; den här funktionen tömmer
// dem i rätt ordning, med ett uttryckligt skydd för andras kataloger.
//
// TVÅ LÄGEN, samma endpoint:
//   POST { }                     → TORRKÖRNING: returnerar vad som skulle raderas.
//   POST { confirm: "<e-post>" } → utför, men bara om e-posten matchar kontot.
//
// 🔑 Bekräftelsen är användarens EGEN e-postadress, inte en ja-knapp. Det är
// den enda oåterkalleliga handlingen i produkten, och den ska kosta ett medvetet
// ögonblick. Jämför PDF-confirm-gaten: ett klick är för billigt för det här.

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) })
  }

  try {
    // Riktig inloggad användare — anon-/publishable-nyckeln bär ingen sub-claim.
    // Det är extra kritiskt här: en öppen raderings-endpoint vore katastrofal.
    const userId = userIdFromAuth(req);
    if (!userId) {
      return jsonResponse(req, { error: 'USER_FACING_LOGIN: Logga in för att radera ditt konto.' }, 401)
    }

    const body = await req.json().catch(() => ({}));
    const confirm = typeof body?.confirm === 'string' ? body.confirm.trim().toLowerCase() : null;

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // ── Samla in läget ────────────────────────────────────────────────────
    const { data: authUser, error: authErr } = await admin.auth.admin.getUserById(userId);
    if (authErr || !authUser?.user) {
      return jsonResponse(req, { error: 'Kunde inte läsa kontot.' }, 500)
    }
    const email = (authUser.user.email || '').toLowerCase();

    const [{ data: ownedTeams }, { data: memberships }] = await Promise.all([
      admin.from('teams').select('id, owner_id').eq('owner_id', userId),
      admin.from('team_members').select('team_id').eq('user_id', userId),
    ]);

    const teamIds = [...new Set([
      ...(ownedTeams || []).map((t: { id: string }) => t.id),
      ...(memberships || []).map((m: { team_id: string }) => m.team_id),
    ].filter(Boolean))];

    const { data: allMembers } = teamIds.length
      ? await admin.from('team_members').select('team_id, user_id').in('team_id', teamIds)
      : { data: [] };

    const { data: teamRows } = teamIds.length
      ? await admin.from('teams').select('id, owner_id').in('id', teamIds)
      : { data: [] };

    const teams = (teamRows || []).map((t: { id: string; owner_id: string }) => ({
      id: t.id,
      owner_id: t.owner_id,
      memberIds: (allMembers || [])
        .filter((m: { team_id: string }) => m.team_id === t.id)
        .map((m: { user_id: string }) => m.user_id),
    }));

    const plan = planAccountDeletion(userId, teams);

    // Räkna vad som försvinner — användaren ska se det INNAN hon bekräftar,
    // inte få veta efteråt.
    const counts: Record<string, number> = {};
    for (const step of DELETION_ORDER) {
      if (!step.column) continue;
      const { count } = await admin.from(step.table)
        .select('*', { count: 'exact', head: true })
        .eq(step.column, userId);
      counts[step.table] = count ?? 0;
    }
    counts.teams = plan.deleteTeamIds.length;

    // ── Torrkörning ───────────────────────────────────────────────────────
    if (!confirm) {
      return jsonResponse(req, {
        dryRun: true,
        email,
        counts,
        blockedTeams: plan.blockedTeams,
        canProceed: plan.canProceed,
      })
    }

    // ── Utför ─────────────────────────────────────────────────────────────
    if (confirm !== email) {
      return jsonResponse(req, { error: 'USER_FACING_CONFIRM: Skriv din e-postadress exakt för att bekräfta.' }, 400)
    }
    if (!plan.canProceed) {
      // Vägra hellre än radera andras kataloger. Se deletionPlan.js.
      return jsonResponse(req, {
        error: 'USER_FACING_TEAM: Du äger ett team där andra fortfarande är medlemmar. Flytta över ägarskapet eller ta bort de andra medlemmarna först — annars skulle deras kataloger raderas med ditt konto.',
        blockedTeams: plan.blockedTeams,
      }, 409)
    }

    const deleted: Record<string, number> = {};
    for (const step of DELETION_ORDER) {
      if (!step.column) continue;
      const { error } = await admin.from(step.table).delete().eq(step.column, userId);
      if (error) {
        // Stanna vid första felet i stället för att fortsätta och lämna ett
        // halvraderat konto som varken är borta eller helt.
        return jsonResponse(req, { error: `Radering avbröts vid ${step.table}: ${error.message}` }, 500)
      }
      deleted[step.table] = counts[step.table] ?? 0;
    }

    // Team jag bara var medlem i: medlemskapet är redan borttaget ovan
    // (team_members på user_id). Teamet självt rörs inte.
    if (plan.deleteTeamIds.length) {
      const { error } = await admin.from('teams').delete().in('id', plan.deleteTeamIds);
      if (error) return jsonResponse(req, { error: `Kunde inte radera team: ${error.message}` }, 500)
      deleted.teams = plan.deleteTeamIds.length;
    }

    // Auth-användaren SIST. teams.owner_id och team_invitations.invited_by är
    // NO ACTION, så det här anropet FALLERAR om något team eller någon inbjudan
    // ligger kvar — vilket är precis meningen: hellre ett tydligt fel än att
    // databasen tyst river andras kataloger via user_data.team_id-kaskaden.
    const { error: delErr } = await admin.auth.admin.deleteUser(userId);
    if (delErr) {
      return jsonResponse(req, { error: `Datan är raderad men kontot kunde inte tas bort: ${delErr.message}` }, 500)
    }

    return jsonResponse(req, { deleted, email })
  } catch (err) {
    return jsonResponse(req, { error: (err as Error).message }, 500)
  }
})
