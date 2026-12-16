import { describe, it, expect } from 'vitest';
import { pdfSource, pdfFailReason, pdfExportBody } from '../../src/lib/pdfExportCount.js';

// Kort share-stats-pdf-downloads: varje PDF räknas, anonymt.
describe('pdfExportCount', () => {
  it('märker var PDF:en kom ifrån', () => {
    expect(pdfSource('/share/abc123')).toBe('share');
    expect(pdfSource('/demo/catalog')).toBe('demo');
    expect(pdfSource('/demo')).toBe('demo');
    expect(pdfSource('/catalog')).toBe('app');
    expect(pdfSource('/demonstration')).toBe('app');
  });

  it('sparar felets art i ett ord, aldrig meddelandet', () => {
    const busy = /unable to create new browser|rate limit exceeded|429/i;
    expect(pdfFailReason('Rate limit exceeded', busy)).toBe('busy');
    expect(pdfFailReason('waitForFunction timed out', busy)).toBe('timeout');
    expect(pdfFailReason('Navigation failed: https://x.se/secret', busy)).toBe('error');
  });

  it('skickar ingen person, bara uttaget', () => {
    const body = pdfExportBody({ source: 'share', signedIn: 0, ok: 1, bytes: 1234.6, ms: -5 });
    expect(body).toEqual({ p_source: 'share', p_signed_in: false, p_ok: true, p_reason: null, p_bytes: 1235, p_ms: 0 });
    expect(Object.keys(body).some((k) => /ip|user|id|email/i.test(k))).toBe(false);
  });
});
