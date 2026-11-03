import { test, expect } from './fixtures';

// Kort `lib-claim-carries-library`. Enhetstestet mockar IndexedDB; det här
// kör claimen mot webbläsarens RIKTIGA IndexedDB: en gäst med eget varumärke
// får en bild i biblioteket, och claimen (som körs efter registreringen) ska
// hitta den under gästens prefix och lägga den i kontots bibliotek.
// Rör aldrig nätet och aldrig ett riktigt konto (registreringen kräver mejl).

test('gästens bilder följer med in i kontot', async ({ page }) => {
  await page.goto('/demo/onboarding');
  await expect.poll(() => page.evaluate(() => !!window.localStorage), { timeout: 20_000 }).toBe(true);

  const result = await page.evaluate(async () => {
    const { startOwnStoreBrand } = await import('/src/lib/guestBrands.js');
    const { setGuestWorkspaceId, getGuestWorkspaceId } = await import('/src/lib/workspaceKey.js');
    const { read } = await import('/src/lib/idbStorage.js');
    const { claimGuestWorkspace } = await import('/src/lib/guestClaim.js');
    const useTableStore = (await import('/src/store/useTableStore.js')).default;
    const useImageStore = (await import('/src/store/useImageStore.js')).default;

    startOwnStoreBrand('teklafabrics.com');
    const guestId = getGuestWorkspaceId();
    useTableStore.getState().importData(
      [{ id: '1', name: 'Name', type: 'text' }, { id: '2', name: 'SKU', type: 'text' }],
      [{ id: 'r1', cells: ['Percale Duvet Cover', 'TK-1'] }],
    );
    useImageStore.setState({ guestMode: true });
    useImageStore.getState().addLinkedImage('https://teklafabrics.com/duvet.jpg', { skus: ['TK-1'], roles: ['main'] });

    // Vänta tills skrivningen till IndexedDB landat under gästens prefix.
    const key = `ws-${guestId}-produlog-images`;
    for (let i = 0; i < 40; i += 1) {
      const lib = await read(key);
      if (JSON.stringify(lib?.folders || []).includes('duvet.jpg')) break;
      await new Promise((r) => setTimeout(r, 100));
    }

    // Läget efter registreringen: inte längre gäst, kontots bibliotek tomt.
    setGuestWorkspaceId(null);
    useImageStore.setState({ guestMode: false, folders: [{ id: '_templates', name: 'Templates', children: [], images: [] }] });

    const receipt = await claimGuestWorkspace();
    return {
      receipt,
      library: JSON.stringify(useImageStore.getState().folders),
    };
  });

  expect(result.receipt.rows).toBe(1);
  expect(result.receipt.images).toBe(1);
  expect(result.library).toContain('duvet.jpg');
});
