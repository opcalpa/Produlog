import { describe, it, expect, beforeEach, vi } from 'vitest';

// KORTET `tbl-batch-cut-at-60-is-silent` (granskningen 2026-11-01).
//
// Servern behåller de första 60 posterna per anrop. Klienten skickade allt i
// ett anrop och sa inget, så Goatlanes 78 rader blev 60 utan ett ord. Nu går
// en längre kolumn i omgångar, och en omgång som fallerar säger hur långt det kom.

vi.mock('../../src/lib/supabase', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } },
}));

import { batchRewrite, BATCH_SIZE } from '../../src/lib/batchRewrite';

const items = (n) => Array.from({ length: n }, (_, i) => ({ rowId: `r${i}`, name: `P${i}`, text: `text ${i}` }));
let calls;

function serve(handler) {
  calls = [];
  globalThis.fetch = vi.fn(async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    const out = handler(body, calls.length);
    return { ok: out.status ? out.status < 400 : true, status: out.status || 200, json: async () => out.body };
  });
}

beforeEach(() => { delete globalThis.fetch; });

describe('batchRewrite i omgångar', () => {
  it('en kort kolumn är ett anrop, som förut', async () => {
    serve((b) => ({ body: { edits: b.items.map((it) => ({ rowId: it.rowId, text: 'x' })) } }));
    const res = await batchRewrite({ mode: 'rewrite', instruction: 'kortare', items: items(12) });
    expect(calls).toHaveLength(1);
    expect(res.edits).toHaveLength(12);
  });

  it('78 rader blir två omgångar och alla 78 kommer tillbaka', async () => {
    serve((b) => ({ body: { edits: b.items.map((it) => ({ rowId: it.rowId, text: 'x' })) } }));
    const rounds = [];
    const res = await batchRewrite({ mode: 'rewrite', instruction: 'kortare', items: items(78) }, { onRound: (i, n) => rounds.push(`${i}/${n}`) });
    expect(calls.map((c) => c.items.length)).toEqual([BATCH_SIZE, 18]);
    expect(res.edits).toHaveLength(78);
    expect(res.partial).toBeUndefined();
    expect(rounds).toEqual(['1/2', '2/2']);
  });

  it('extrahera låser omgång 2 till omgång 1:s kolumner och rättar ordningen', async () => {
    serve((b, n) => n === 1
      ? { body: { columns: ['Material', 'Färg'], edits: b.items.map((it) => ({ rowId: it.rowId, values: ['bomull', 'svart'] })) } }
      : { body: { columns: ['färg', 'Material'], edits: b.items.map((it) => ({ rowId: it.rowId, values: ['vit', 'ull'] })) } });
    const res = await batchRewrite({ mode: 'extract', items: items(70) });
    expect(calls[1].instruction).toMatch(/Material, Färg/);
    expect(res.columns).toEqual(['Material', 'Färg']);
    expect(res.edits.at(-1).values).toEqual(['ull', 'vit']);
  });

  it('en senare omgång som fallerar lämnar det som hanns, och säger hur långt', async () => {
    serve((b, n) => n === 1
      ? { body: { edits: b.items.map((it) => ({ rowId: it.rowId, text: 'x' })) } }
      : { status: 429, body: { error: "USER_FACING_LIMIT: You've used today's AI edits." } });
    const res = await batchRewrite({ mode: 'fill', items: items(78) });
    expect(res.edits).toHaveLength(BATCH_SIZE);
    expect(res.partial).toEqual({ done: BATCH_SIZE, total: 78, userError: "You've used today's AI edits." });
  });

  it('fallerar första omgången är det ett vanligt fel, inget delresultat', async () => {
    serve(() => ({ status: 500, body: { error: 'boom' } }));
    const res = await batchRewrite({ mode: 'rewrite', instruction: 'x', items: items(78) });
    expect(res.error).toBe('boom');
    expect(res.edits).toBeUndefined();
  });
});
