// handoff/components/usePersist.js
// The single gate for ALL persistence operations.
// Members & owners → real Supabase sync.
// Guests → contextual signup modal.
//
// See spec 02 (Demo as real product) for the full architecture.

import useWorkspaceStore from '../store/useWorkspaceStore';
import useGuestModal from '../store/useGuestModal';
import { saveStoreForTeam } from '../lib/cloudStorage';  // your existing Supabase wrapper

/**
 * Persistence gate. Always call this for save/export/share/upload.
 * Components stay clean — they don't branch on isGuest themselves.
 */
export default function usePersist() {
  const isGuest = useWorkspaceStore((s) => s.isGuest);
  const activeId = useWorkspaceStore((s) => s.activeId);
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
    // Save catalog page store + table store to the cloud
    save: gate('save', async ({ table, catalog, profile, images }) => {
      const ops = [];
      if (table)    ops.push(saveStoreForTeam(activeId, 'table',    table));
      if (catalog)  ops.push(saveStoreForTeam(activeId, 'catalog',  catalog));
      if (profile)  ops.push(saveStoreForTeam(activeId, 'profile',  profile));
      if (images)   ops.push(saveStoreForTeam(activeId, 'images',   images));
      return Promise.all(ops);
    }),

    // Export to PDF (uses your existing export pipeline)
    exportPdf: gate('exportPdf', async ({ catalogId, options }) => {
      // Hook to your existing export route, e.g.:
      // const blob = await fetch(`/api/export/${catalogId}.pdf`).then(r => r.blob());
      // saveAs(blob, `${catalogId}.pdf`);
    }),

    // Create a shareable smart link
    createShare: gate('createShare', async ({ catalogId, permissions }) => {
      // POST to your share API; returns { url, id }
    }),

    // Upload one or more images to the library
    upload: gate('upload', async ({ folderId, files }) => {
      // Your existing IndexedDB + Supabase storage flow
    }),
  };
}

/* Usage in a component:
   const { save, exportPdf } = usePersist();
   <button onClick={() => exportPdf({ catalogId: 'aw26' }).catch(e => {
     if (e.message !== 'GUEST_GATED') console.error(e);
   })}>Export PDF</button>
*/
