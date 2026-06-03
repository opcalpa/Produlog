// Demo-seed registry for guest mode (Direction B / spec 02).
//
// `useWorkspaceStore.enterGuestMode(sampleId)` hydrates the core zustand stores
// from `DEMO_SEEDS[sampleId]`. Each seed mirrors the live store shapes (see any
// of the files below) — data only, no real imagery. The catalog look comes from
// the seed's `templateId` (mapped through the proven mapTemplateToDocumentStyles).
//
// BRAND_INDEX is the light list the brand picker renders (no row/profile payload).

import maja from './maja';
import nordbrenn from './nordbrenn';
import argile from './argile';

export const DEMO_SEEDS = { maja, nordbrenn, argile };

export const DEFAULT_SAMPLE_ID = 'maja';

export const BRAND_INDEX = [maja, nordbrenn, argile].map((s) => ({
  id: s.brandId,
  label: s.brandLabel,
  blurb: s.blurb,
  accent: s.accent,
  cover: s.profile?.seasonImage ?? null,
  templateId: s.templateId,
  count: s.table?.rows?.length ?? 0,
}));
