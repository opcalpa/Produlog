import { describe, it, expect, vi, afterEach } from 'vitest';
import { onRequestGet, isBlockedHost } from '../../functions/api/fetch-image.js';

const call = (url) => onRequestGet({ request: new Request(`https://getprodulog.com/api/fetch-image?url=${encodeURIComponent(url)}`) });

describe('fetch-image (custom-paste-image)', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('refuses internal hosts and non-http urls without fetching', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    for (const u of ['http://localhost/a.png', 'http://169.254.169.254/latest', 'file:///etc/passwd', 'http://10.0.0.1/x.png', 'nonsense']) {
      expect((await call(u)).status).toBe(400);
    }
    expect(f).not.toHaveBeenCalled();
    expect(isBlockedHost('cdn.shopify.com')).toBe(false);
  });
  it('passes a picture through with its type', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([137, 80, 78, 71]), { headers: { 'content-type': 'image/png' } })));
    const res = await call('https://example.com/logo.png');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    expect(new Uint8Array(await res.arrayBuffer()).length).toBe(4);
  });
  it('refuses a page that is not a picture, and one that is too large', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>', { headers: { 'content-type': 'text/html' } })));
    expect((await call('https://example.com/')).status).toBe(415);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('x', { headers: { 'content-type': 'image/png', 'content-length': String(9 * 1024 * 1024) } })));
    expect((await call('https://example.com/huge.png')).status).toBe(413);
  });
});
