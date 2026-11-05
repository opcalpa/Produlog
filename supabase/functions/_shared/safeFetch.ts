// Hämta en användarvald adress SÄKERT: SSRF-grind per omdirigeringshopp,
// byte-budget under läsning, timeout. Lyft ur ingest-feed så butiks-importen
// (som gör upp till ~30 hämtningar per anrop) inte blir en tredje kopia av
// samma regler som sedan driver isär.
//
// ingest-feed behåller tills vidare sin inlinade variant — den är bevisad i
// prod och rörs inte i samma commit som en ny funktion. Kort: samla dem.

import { isSafeFeedURL, nextHopIsSafe } from "./guards.js";

export interface SafeFetchResult {
  ok: boolean;
  status: number;
  text: string;
  finalUrl: string;
  error?: string;
}

const MAX_REDIRECTS = 3;

export async function safeFetchText(
  url: string,
  opts: { timeoutMs: number; maxBytes: number; accept?: string; cookie?: string },
): Promise<SafeFetchResult> {
  if (!isSafeFeedURL(url)) return { ok: false, status: 0, text: '', finalUrl: url, error: 'unsafe url' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  try {
    let current = url;
    let res: Response | null = null;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      res = await fetch(current, {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          // En webbläsarlik UA: flera butiker (Shopify bakom botskydd) svarar
          // 403 på allt som inte ser ut som en webbläsare. Vi hämtar publika
          // sidor en gång per demo — det är inte scraping i volym.
          'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0 Safari/537.36 Produlog-store-import/1',
          accept: opts.accept || 'application/json, application/xml, text/html, */*',
          'accept-language': 'sv-SE,sv;q=0.9,en;q=0.8',
          // Shopify Markets: marknaden (prisvalutan) väljs av cookien, se
          // shopifyLocalizationCookie. Bara den, aldrig något om besökaren.
          ...(opts.cookie ? { cookie: opts.cookie } : {}),
        },
      });
      if (res.status < 300 || res.status >= 400) break;
      const location = res.headers.get('location');
      if (!nextHopIsSafe(location, current)) {
        return { ok: false, status: res.status, text: '', finalUrl: current, error: 'unsafe redirect' };
      }
      current = new URL(location!, current).toString();
      res = null;
    }
    if (!res) return { ok: false, status: 0, text: '', finalUrl: current, error: 'too many redirects' };
    if (!res.ok) return { ok: false, status: res.status, text: '', finalUrl: current };

    const reader = res.body?.getReader();
    if (!reader) return { ok: false, status: res.status, text: '', finalUrl: current, error: 'empty body' };
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > opts.maxBytes) { await reader.cancel(); break; } // ta det vi fått, sidhuvudet räcker för JSON-LD
      chunks.push(value);
    }
    const merged = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0));
    let offset = 0;
    for (const c of chunks) { merged.set(c, offset); offset += c.byteLength; }
    return { ok: true, status: res.status, text: new TextDecoder('utf-8').decode(merged), finalUrl: current };
  } catch (e) {
    const aborted = (e as Error)?.name === 'AbortError';
    return { ok: false, status: 0, text: '', finalUrl: url, error: aborted ? 'timeout' : 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}
