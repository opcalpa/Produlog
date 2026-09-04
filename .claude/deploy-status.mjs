// deploy-status.mjs — "gick min push faktiskt ut i luften?"
//
// 🔑 VARFÖR DEN HÄR FILEN FINNS (mätt 2026-09-04, dyrt).
//
// Sex Cloudflare-deployer i rad fallerade medan alla fyra GitHub-workflows
// lyste grönt, och prod stod stilla i TIO TIMMAR. Orsaken var ett syntaxfel i
// functions/ — men det som gjorde felet långlivat var inte buggen, det var att
// ingen visste om den:
//
//  · GitHub Actions och Cloudflare Pages är TVÅ SKILDA SYSTEM. Grön CI säger
//    ingenting om CF:s bygge. Rutinen `feedback_deploy_verify` kollade bara
//    GH check-runs och missade därför hela felet.
//  · `version.json` säger att prod är GAMMAL, aldrig VARFÖR. "Står kvar" lästes
//    som "köar" i timmar, när sanningen var "fallerar varje gång".
//  · Byggloggen fanns hela tiden — bakom en utgången wrangler-inloggning.
//
// Regeln som följer: en push är inte levererad förrän CF säger `deploy success`
// OCH prod svarar med rätt hash. Det här skriptet svarar på båda på en gång, och
// skriver ut byggloggens sista rader när något fallerat — så nästa gång tar
// diagnosen sekunder i stället för timmar.
//
// Kör: node .claude/deploy-status.mjs
// Kräver en giltig wrangler-inloggning (`npx wrangler login`).

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

const ACCOUNT = '4095f3aee95b7024e69b13fccd0cd782';
const PROJECT = 'produlog';
const SITE = 'https://getprodulog.com';

function wranglerToken() {
  const paths = [
    join(homedir(), 'Library/Preferences/.wrangler/config/default.toml'),
    join(homedir(), '.wrangler/config/default.toml'),
  ];
  for (const p of paths) {
    try {
      const m = /oauth_token\s*=\s*"([^"]+)"/.exec(readFileSync(p, 'utf8'));
      if (m) return m[1];
    } catch { /* nästa sökväg */ }
  }
  return null;
}

async function api(token, path) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/pages/projects/${PROJECT}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`CF API ${res.status} — inloggningen kan ha gått ut. Kör: npx wrangler login`);
  return res.json();
}

const token = wranglerToken();
if (!token) {
  console.error('Ingen wrangler-inloggning hittad. Kör: npx wrangler login');
  process.exit(2);
}

const head = execSync('git rev-parse --short HEAD').toString().trim();
const live = await fetch(`${SITE}/version.json?cb=${head}`)
  .then((r) => r.json()).then((j) => j.v).catch(() => null);

const { result: deployments = [] } = await api(token, '/deployments?per_page=5');

console.log(`HEAD lokalt : ${head}`);
console.log(`Prod svarar : ${live || '(kunde inte läsas)'}`);
console.log('');
console.log('Senaste deployer:');
let failed = null;
for (const d of deployments) {
  const commit = (d.deployment_trigger?.metadata?.commit_hash || '').slice(0, 7);
  const stage = d.latest_stage || {};
  const mark = stage.status === 'failure' ? '✘' : stage.status === 'success' ? '✔' : '…';
  console.log(`  ${mark} ${commit || d.short_id}  ${stage.name}/${stage.status}`);
  if (!failed && stage.status === 'failure') failed = d;
}

// 🔑 VISA BARA LOGGEN NÄR DEN ÄR AKTUELL. Första versionen dumpade den senaste
// fallerade byggloggen ALLTID — så direkt efter att pipelinen läkt stod ett rött
// "✘ [ERROR] Expected ;" precis ovanför "✔ LEVERERAT". Ett verktyg som visar ett
// skräckinjagande fel bredvid ett godkänt svar är en kontroll som ljuger, och det
// är exakt den klassen den här sessionen ägnats åt. Loggen visas när det SENASTE
// försöket fallerade; är det äldre nämns det bara med en rad.
const newest = deployments[0]?.latest_stage || {};
const newestFailed = newest.status === 'failure';

if (failed && newestFailed) {
  // Loggen är hela poängen: utan den blir "fallerade" bara en ny gåta.
  console.log(`\nSista raderna ur den senaste FALLERADE byggloggen (${failed.short_id}):`);
  try {
    const logs = await api(token, `/deployments/${failed.id}/history/logs`);
    const lines = logs?.result?.data || [];
    for (const l of lines.slice(-12)) console.log('  ' + String(l.line || '').slice(0, 220));
  } catch (e) {
    console.log('  (kunde inte hämta loggen: ' + e.message + ')');
  }
} else if (failed) {
  console.log(`\n(Äldre fallerad deploy i listan: ${failed.short_id}. Senaste försöket gick igenom.)`);
}

const landed = live && head && live === head;
console.log('');
console.log(landed
  ? `✔ LEVERERAT — prod kör ${head}.`
  : `✘ INTE LEVERERAT — prod kör ${live}, du står på ${head}.`);
process.exit(landed ? 0 : 1);
