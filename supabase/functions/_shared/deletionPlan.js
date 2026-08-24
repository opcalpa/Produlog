// Vad ska hända när en användare raderar sitt konto?
//
// Bruten ur delete-account/index.ts för att den går att testa här. Det är den
// enda funktionen i kodbasen som beslutar om REJÄL, oåterkallelig dataförlust,
// och därför den som minst av allt får bygga på en gissning.
//
// 🔑 FARAN: `user_data.team_id -> teams ON DELETE CASCADE` finns i schemat. Raderar man ett team försvinner ALLA medlemmars kataloger i det
// teamet — inte bara ägarens. En kontoradering som naivt tar bort användarens
// team skulle alltså tyst radera kollegornas arbete. Därför avgör den här
// funktionen team för team, och vägrar hellre än gissar.

/**
 * @param {string} userId
 * @param {Array<{id: string, owner_id: string, memberIds: string[]}>} teams
 *        Alla team användaren äger ELLER är medlem i.
 * @returns {{
 *   deleteTeamIds: string[],      // team som är trygga att radera (ensam medlem)
 *   leaveTeamIds: string[],       // team jag bara är medlem i → lämna, radera inte
 *   blockedTeams: Array<{id: string, otherMembers: number}>, // kräver Calles/ägarens beslut
 *   canProceed: boolean
 * }}
 */
export function planAccountDeletion(userId, teams = []) {
  const deleteTeamIds = [];
  const leaveTeamIds = [];
  const blockedTeams = [];

  for (const team of teams) {
    const members = Array.isArray(team.memberIds) ? team.memberIds : [];
    const others = members.filter((id) => id !== userId);

    if (team.owner_id !== userId) {
      // Jag är medlem, inte ägare: jag lämnar teamet. Teamet rörs inte.
      leaveTeamIds.push(team.id);
      continue;
    }
    if (others.length === 0) {
      // Ensam i mitt eget team → tryggt att radera med allt innehåll.
      deleteTeamIds.push(team.id);
      continue;
    }
    // Jag äger ett team där andra jobbar. Att radera det skulle ta deras
    // kataloger med sig. Vi VÄGRAR hellre än gissar — användaren får först
    // flytta över ägarskapet eller ta bort de andra medlemmarna.
    blockedTeams.push({ id: team.id, otherMembers: others.length });
  }

  return {
    deleteTeamIds,
    leaveTeamIds,
    blockedTeams,
    canProceed: blockedTeams.length === 0,
  };
}

/**
 * Ordningen tabeller töms i. Barn före förälder, och auth-användaren SIST.
 *
 * Med FK:erna från 20260825140000 skulle mycket städas automatiskt, men
 * raderingen görs ändå explicit: den blir läsbar, loggbar och oberoende av
 * att en constraint inte råkar tappas bort i en framtida migrering.
 * `teams.owner_id` är dessutom RESTRICT, så teamen MÅSTE bort dessförinnan.
 */
export const DELETION_ORDER = [
  // ⚠️ team_invitations.invited_by -> auth.users är NO ACTION. Ligger en enda
  // inbjudan kvar FALLERAR hela auth-raderingen på sista raden, efter att all
  // annan data redan är borta — värsta tänkbara halvvägs-tillstånd. Den måste
  // därför tömmas FÖRST, och det är också rätt i sak: en inbjudan från ett
  // konto som inte finns kan ingen ändå acceptera.
  { table: 'team_invitations', column: 'invited_by' },
  { table: 'shared_catalogs', column: 'owner_id' }, // share_events cascade härifrån
  { table: 'agent_memory', column: 'user_id' },
  { table: 'agent_events', column: 'user_id' },
  { table: 'agent_route_usage', column: 'user_id' },
  { table: 'edge_fn_usage', column: 'user_id' },
  { table: 'user_data', column: 'user_id' },
  { table: 'team_members', column: 'user_id' },
  // teams raderas separat och villkorat — bara de i deleteTeamIds.
  // teams.owner_id är NO ACTION, så ligger ett team kvar fallerar auth-
  // raderingen. Det är avsiktligt: hellre ett tydligt fel än andras data borta.
];
