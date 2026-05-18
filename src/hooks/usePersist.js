// The single gate for ALL persistence operations (Direction B / spec 02).
// Members & owners → real Supabase sync. Guests → contextual signup modal.
//
// Adapted from Design/20260518/handoff/components/usePersist.js. The handoff
// assumed a `saveStoreForTeam(teamId, key, data)` wrapper; the real
// src/lib/cloudStorage.js exposes `saveStore(storeKey, data)` which resolves
// the active team itself (and debounces). So we call saveStore with the
// workspace-prefixed base keys — exactly what each zustand store already does
// on its own, which is why the existing member save flow is unaffected.

import useWorkspaceStore from '../store/useWorkspaceStore';
import useGuestModal from '../store/useGuestModal';
import { saveStore } from '../lib/cloudStorage';
import { wsKey, BASE_KEYS } from '../lib/workspaceKey';

/**
 * Persistence gate. Always call this for save/export/share/upload.
 * Components stay clean — they don't branch on isGuest themselves.
 */
export default function usePersist() {
  const isGuest = useWorkspaceStore((s) => s.isGuest);
  const showSignup = useGuestModal((s) => s.show);

  const gate = (reason, run) => async (payload) => {
    if (isGuest) {
      // Show contextual signup modal. Don't run the action.
      showSignup({ reason, payload });
      throw new Error('GUEST_GATED');
    }
    return run(payload);
  };

  return {
    // Persist any subset of the core stores to the cloud. saveStore debounces
    // and resolves the active team internally, so passing the wsKey()-prefixed
    // base key matches the stores' own write path (cloudStorage strips it).
    save: gate('save', async ({ table, catalog, profile, images }) => {
      if (table) saveStore(wsKey(BASE_KEYS.table), table);
      if (catalog) saveStore(wsKey(BASE_KEYS.catalog), catalog);
      if (profile) saveStore(wsKey(BASE_KEYS.profile), profile);
      if (images) saveStore(wsKey(BASE_KEYS.images), images);
    }),

    // Export to PDF (wired to the existing /api/render-pdf pipeline by the
    // caller; this gate only decides whether a guest is allowed to proceed).
    exportPdf: gate('exportPdf', async (payload) => payload),

    // Create a shareable smart link (server storage required).
    createShare: gate('createShare', async (payload) => payload),

    // Upload one or more images to the library.
    upload: gate('upload', async (payload) => payload),
  };
}

/* Usage in a component:
   const { save, exportPdf } = usePersist();
   exportPdf({ catalogId: 'aw26' }).catch((e) => {
     if (e.message !== 'GUEST_GATED') console.error(e);
   });
*/
