// Ett tomt skal är ett tomt skal (careofcarl.se 2026-11-30): snabbläsaren
// hämtade 24 av 24 tomma produktsidor, 13 s, innan golvet fick börja. Efter
// sex tomma sidor ger den upp och säger samma sak som förut.
import { describe, it, expect } from 'vitest';
import { runStoreCascade } from '../../supabase/functions/_shared/storeCascade.js';

const ORIGIN = 'https://skal.example';
const urls = Array.from({ length: 24 }, (_, i) => `${ORIGIN}/products/vara-${i + 1}`);
const sitemap = `<?xml version="1.0"?><urlset>${urls.map((u) => `<url><loc>${u}</loc></url>`).join('')}</urlset>`;
const shell = '<!doctype html><html><head><title>Skal</title></head><body><div id="app"></div></body></html>';

describe('snabbläsaren ger upp på ett tomt skal', () => {
  it('hämtar inte alla 24 produktsidor när de första är tomma', async () => {
    const fetched = [];
    const fetchText = async (url) => {
      if (url.endsWith('/sitemap.xml')) return { ok: true, status: 200, text: sitemap, finalUrl: url };
      if (url.includes('/products/')) { fetched.push(url); return { ok: true, status: 200, text: shell, finalUrl: url }; }
      return { ok: false, status: 404, text: '', finalUrl: url };
    };
    const out = await runStoreCascade({ origin: ORIGIN, want: 24, fetchText, now: () => 0 });
    expect(out.ok).toBe(false);
    expect(out.reason).toBe('client-rendered');
    expect(fetched.length).toBeLessThanOrEqual(12);
  });
});
