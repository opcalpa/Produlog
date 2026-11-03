import { describe, it, expect } from 'vitest';
import { askConfirm, askText, setDialogHost } from '../../src/lib/ask';

describe('askConfirm / askText', () => {
  it('resolves as cancelled when no host is mounted, instead of hanging', async () => {
    expect(await askConfirm({ title: 'x' })).toBe(false);
    expect(await askText({ title: 'x' })).toBe(null);
  });

  it('hands the question to the host and resolves with its answer', async () => {
    const seen = [];
    const off = setDialogHost((q) => { seen.push(q); q.resolve(q.kind === 'text' ? 'Skor' : true); });
    expect(await askConfirm({ title: 'Ta bort?', danger: true })).toBe(true);
    expect(await askText({ title: 'Namn', value: 'a' })).toBe('Skor');
    expect(seen.map((q) => [q.kind, q.title])).toEqual([['confirm', 'Ta bort?'], ['text', 'Namn']]);
    expect(seen[0].danger).toBe(true);
    off();
    expect(await askConfirm({ title: 'y' })).toBe(false);
  });

  it('an old host unmounting does not unregister a newer one', async () => {
    const offOld = setDialogHost((q) => q.resolve(false));
    setDialogHost((q) => q.resolve(true));
    offOld();
    expect(await askConfirm({ title: 'z' })).toBe(true);
  });
});
