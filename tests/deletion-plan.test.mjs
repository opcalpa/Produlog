// Vakt för kontoraderingens team-beslut.
//
// Det här är den enda funktionen i kodbasen som beslutar om oåterkallelig
// dataförlust. Faran är konkret: `user_data.team_id -> teams ON DELETE CASCADE`
// fanns redan i schemat, så att radera ett team tar ALLA medlemmars kataloger
// med sig. En naiv kontoradering hade tyst raderat kollegornas arbete.
//
// Kör: node --test tests/deletion-plan.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planAccountDeletion, DELETION_ORDER } from '../supabase/functions/_shared/deletionPlan.js';

const ME = 'user-me';
const OTHER = 'user-other';

test('ensam i mitt eget team → teamet raderas med mig', () => {
  const p = planAccountDeletion(ME, [{ id: 't1', owner_id: ME, memberIds: [ME] }]);
  assert.deepEqual(p.deleteTeamIds, ['t1']);
  assert.deepEqual(p.blockedTeams, []);
  assert.equal(p.canProceed, true);
});

test('team utan medlemslista alls → behandlas som ensamt', () => {
  const p = planAccountDeletion(ME, [{ id: 't1', owner_id: ME }]);
  assert.deepEqual(p.deleteTeamIds, ['t1']);
  assert.equal(p.canProceed, true);
});

test('JAG ÄGER ETT TEAM DÄR ANDRA JOBBAR → BLOCKERAS, aldrig raderas', () => {
  // Utan den här regeln raderar min kontoradering OTHERs kataloger.
  const p = planAccountDeletion(ME, [{ id: 't1', owner_id: ME, memberIds: [ME, OTHER] }]);
  assert.deepEqual(p.deleteTeamIds, []);
  assert.deepEqual(p.blockedTeams, [{ id: 't1', otherMembers: 1 }]);
  assert.equal(p.canProceed, false);
});

test('jag är bara medlem → jag lämnar, teamet överlever', () => {
  const p = planAccountDeletion(ME, [{ id: 't1', owner_id: OTHER, memberIds: [ME, OTHER] }]);
  assert.deepEqual(p.leaveTeamIds, ['t1']);
  assert.deepEqual(p.deleteTeamIds, []);
  assert.equal(p.canProceed, true);
});

test('blandat: ett eget ensamt, ett delat jag äger, ett jag bara är med i', () => {
  const p = planAccountDeletion(ME, [
    { id: 'ensamt', owner_id: ME, memberIds: [ME] },
    { id: 'delat', owner_id: ME, memberIds: [ME, OTHER, 'user-three'] },
    { id: 'gast', owner_id: OTHER, memberIds: [ME, OTHER] },
  ]);
  assert.deepEqual(p.deleteTeamIds, ['ensamt']);
  assert.deepEqual(p.leaveTeamIds, ['gast']);
  assert.deepEqual(p.blockedTeams, [{ id: 'delat', otherMembers: 2 }]);
  // ETT blockerat team stoppar HELA raderingen — inte bara det teamet.
  assert.equal(p.canProceed, false);
});

test('inga team alls → går igenom', () => {
  const p = planAccountDeletion(ME, []);
  assert.equal(p.canProceed, true);
  assert.deepEqual(p.deleteTeamIds, []);
});

test('dubbletter i medlemslistan räknas inte som andra medlemmar', () => {
  const p = planAccountDeletion(ME, [{ id: 't1', owner_id: ME, memberIds: [ME, ME] }]);
  assert.equal(p.canProceed, true);
  assert.deepEqual(p.deleteTeamIds, ['t1']);
});

test('raderingsordningen tömmer team_invitations FÖRST och nämner inte teams', () => {
  const tables = DELETION_ORDER.map((s) => s.table);
  // team_invitations.invited_by är NO ACTION mot auth.users: ligger en inbjudan
  // kvar fallerar auth-raderingen SIST, när all annan data redan är borta.
  assert.equal(tables[0], 'team_invitations');
  assert.ok(tables.indexOf('user_data') < tables.indexOf('team_members'));
  // teams hanteras separat och villkorat — hamnar den i listan raderas den
  // ovillkorligt, vilket är exakt buggen testerna ovan skyddar mot.
  assert.ok(!tables.includes('teams'));
  // Varje steg måste filtrera på en kolumn som pekar ut ANVÄNDAREN — annars
  // raderar steget hela tabellen. Vitlistan är avsiktligt kort: en ny kolumn
  // här ska tvinga fram ett aktivt beslut, inte glida in.
  for (const s of DELETION_ORDER) {
    assert.ok(s.column, `steget ${s.table} saknar kolumn — skulle radera allt`);
    assert.match(s.column, /^(user_id|owner_id|invited_by)$/);
  }
});
