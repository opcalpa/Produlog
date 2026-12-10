import { describe, it, expect, vi, afterEach } from 'vitest';
import { onRequestGet } from '../../functions/api/store-json.js';

const call = (url) => onRequestGet({ request: new Request(`https://getprodulog.com/api/store-json?url=${encodeURIComponent(url)}`) });

describe('store-json (omvägen för Shopify-listan vid 429)', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('släpper bara igenom products.json på en publik https-värd', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    for (const u of ['https://t.se/', 'https://t.se/cart.js', 'http://t.se/products.json', 'https://localhost/products.json', 'https://10.0.0.1/products.json', 'https://t.se/admin/products.json', 'nonsense']) {
      expect((await call(u)).status).toBe(400);
    }
    expect(f).not.toHaveBeenCalled();
  });
  it('ger butikens lista, även en kollektions', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u) => Object.defineProperty(new Response('{"products":[]}', { headers: { 'content-type': 'application/json' } }), 'url', { value: u })));
    const res = await call('https://t.se/products.json?limit=50');
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('{"products":[]}');
    expect((await call('https://t.se/collections/sale/products.json?limit=50')).status).toBe(200);
  });
  it('för vidare butikens status, så ett 429 syns som 429', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 429 })));
    expect((await call('https://t.se/products.json')).status).toBe(429);
  });
});
