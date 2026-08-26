import { describe, it, expect, beforeEach, vi } from 'vitest';

// Regression: Kaisas gästgrind ("skapa konto så matchar jag stilen") renderar en
// knapp via meddelandets `loginCta`. Flaggan persistades INTE, så efter en
// omladdning kom uppmaningen tillbaka som död text — mätt i prod 2026-08-26.
// Testet håller fast både halvorna: att flaggan skrivs, och att den hydreras.

// MemoryStorage (tests/unit/setup.js) har key(i)/length, inte uppräkningsbara
// nycklar — leta upp trådens nyckel som en riktig Storage hade gjort.
function storedThread() {
  for (let i = 0; i < sessionStorage.length; i += 1) {
    const k = sessionStorage.key(i);
    if (k && k.includes('assistant')) return JSON.parse(sessionStorage.getItem(k));
  }
  return null;
}

describe('assistant thread persistence', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.resetModules();
  });

  it('persists loginCta so the gate keeps its button after a reload', async () => {
    const { default: useAssistantStore } = await import('../../src/store/useAssistantStore');
    useAssistantStore.getState().addMessage({ role: 'assistant', text: 'Skapa ett gratiskonto…', loginCta: 'styleMatch' });

    const saved = storedThread();
    expect(saved).toHaveLength(1);
    expect(saved[0].loginCta).toBe('styleMatch');
  });

  it('hydrates loginCta from storage', async () => {
    const { default: first } = await import('../../src/store/useAssistantStore');
    first.getState().addMessage({ role: 'assistant', text: 'gated', loginCta: 'styleMatch' });

    vi.resetModules();
    const { default: rehydrated } = await import('../../src/store/useAssistantStore');
    const [msg] = rehydrated.getState().messages;
    expect(msg.text).toBe('gated');
    expect(msg.loginCta).toBe('styleMatch');
  });

  it('still drops the heavy receipt snapshot and pending proposals', async () => {
    const { default: useAssistantStore } = await import('../../src/store/useAssistantStore');
    useAssistantStore.getState().addMessage({
      role: 'assistant',
      receipt: { items: [{ summary: 'x', ok: true }], snapshot: { huge: true } },
      proposals: [{ id: 'p1' }],
    });

    const [saved] = storedThread();
    expect(saved.receipt.items).toHaveLength(1);
    expect(saved.receipt.snapshot).toBeUndefined();
    expect(saved.proposals).toBeUndefined();
  });
});
