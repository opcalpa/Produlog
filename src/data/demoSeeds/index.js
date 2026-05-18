// Demo-seed registry for guest mode (Direction B / spec 02).
//
// `useWorkspaceStore.enterGuestMode(sampleId)` hydrates the core zustand
// stores from `DEMO_SEEDS[sampleId]`. Each seed mirrors the live store
// shapes — see Design/20260518/handoff/data/demoSeed.example.json for the
// canonical shape (Maja Linen Studio):
//
//   {
//     brandId, brandLabel,
//     table:   { headers, rows, categoryImages, categoryDescriptions },
//     profile: { ...useProfileStore fields },
//     imageFolders: [ ...useImageStore folders ],
//     catalog: { pageOrder, specialPages, documentStyles },
//   }
//
// Authoring the three real sample brands (Maja / Nordbrenn / Argile) with
// non-placeholder imagery is tracked separately — it's an open question in
// spec 02 (which brands ship, default rotation). The registry stays empty
// until those land; enterGuestMode degrades gracefully on a missing seed.

export const DEMO_SEEDS = {};

export const DEFAULT_SAMPLE_ID = 'maja';
