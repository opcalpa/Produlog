// Produlogs uptime-kontroll och Supabase-keepalive, flyttade från GitHub
// Actions (uptime.yml, supabase-keepalive.yml) 2026-11-09. Samma tre lager som
// förut, i samma ordning, med samma larmväg:
//
//   1+2. Landningen svarar 200, /demo har SPA-roten, och bundlen den pekar på laddar.
//   3.   /demo/catalog renderas hela vägen till en PDF via /api/render-pdf.
//   Larm: en rad i contact_messages → Resend-mejlet till Calle.
//
// Det dagliga schemat (04:23 UTC) pingar Supabase REST så att projektet aldrig
// räknas som inaktivt. Vilket HTTP-svar som helst räknas som aktivitet; bara
// ett uteblivet svar är ett fel.

const UPTIME_CRON = '17 */2 * * *';

async function get(url, init = {}, ms = 20_000) {
  return fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
}

export async function checkUptime(env) {
  const site = env.SITE;
  const landing = await get(`${site}/`).catch(() => null);
  if (!landing) throw new Error('landing unreachable');
  if (landing.status !== 200) throw new Error(`landing returned ${landing.status}`);

  const demo = await get(`${site}/demo`).catch(() => null);
  if (!demo) throw new Error('demo unreachable');
  const html = await demo.text();
  if (!html.includes('id="root"')) throw new Error('demo HTML missing SPA root');

  const bundle = (html.match(/\/assets\/index-[A-Za-z0-9_-]*\.js/) || [])[0];
  if (!bundle) throw new Error('no bundle reference in demo HTML');
  const b = await get(`${site}${bundle}`).catch(() => null);
  if (!b) throw new Error('bundle unreachable');
  if (b.status !== 200) throw new Error(`bundle ${bundle} returned ${b.status}`);

  const pdf = await get(`${site}/api/render-pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: '/demo/catalog', format: 'A4', filename: 'uptime-check.pdf' }),
  }, 120_000).catch(() => null);
  if (!pdf) throw new Error('render-pdf unreachable');
  const body = new Uint8Array(await pdf.arrayBuffer());
  if (pdf.status !== 200) {
    throw new Error(`render-pdf returned ${pdf.status}: ${new TextDecoder().decode(body.slice(0, 200))}`);
  }
  if (new TextDecoder().decode(body.slice(0, 5)) !== '%PDF-') throw new Error('render-pdf 200 but body is not a PDF');
  return `HTML + bundle OK (${bundle}), demo catalog rendered (${body.length} bytes)`;
}

export async function pingSupabase(env) {
  const res = await get(`${env.SUPABASE_URL}/rest/v1/shared_catalogs?select=id&limit=1`, {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}` },
  }).catch(() => null);
  if (!res) throw new Error('keepalive: no HTTP response from Supabase');
  return `keepalive OK (HTTP ${res.status})`;
}

async function alert(env, reason) {
  if (!env.SUPABASE_ANON_KEY) return;
  await get(`${env.SUPABASE_URL}/rest/v1/contact_messages`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: 'uptime@worker.produlog',
      message: `[UPTIME ALERT] getprodulog.com check failed: ${reason} — Cloudflare Worker produlog-uptime (Workers → produlog-uptime → Logs)`,
    }),
  }).catch(() => null);
}

export default {
  async scheduled(event, env, ctx) {
    const job = event.cron === UPTIME_CRON ? checkUptime : pingSupabase;
    try {
      console.log(await job(env));
    } catch (err) {
      console.error(String(err?.message || err));
      ctx.waitUntil(alert(env, String(err?.message || err)));
      throw err; // syns som misslyckad körning i Cloudflares logg
    }
  },
};
