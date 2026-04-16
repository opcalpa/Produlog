// Seed a fresh workspace's localStorage cache with empty (but valid)
// store shapes so the Zustand stores don't fall back to the first-install
// sample data on reload.
//
// We keep the default column scaffolding for the product table (otherwise
// the table renders unusably empty) but zero rows.

import { BASE_KEYS } from '../../lib/workspaceKey';
import { defaultHeaders } from '../../data/sampleData';

export function seedEmptyWorkspace(teamId) {
  if (!teamId) return;
  const prefix = `ws-${teamId}-`;

  const writes = {
    [BASE_KEYS.table]: {
      headers: defaultHeaders,
      rows: [],
      categoryImages: {},
      categoryDescriptions: {},
    },
    [BASE_KEYS.images]: { folders: [] },
    [BASE_KEYS.catalog]: { specialPages: {}, pageOrder: [] },
    [BASE_KEYS.profile]: {},
    [BASE_KEYS.categoryExtraColumns]: [],
    [BASE_KEYS.categoryExtraData]: {},
    [BASE_KEYS.brandKits]: [],
  };

  for (const [baseKey, value] of Object.entries(writes)) {
    try {
      localStorage.setItem(prefix + baseKey, JSON.stringify(value));
    } catch {
      // quota or serialization — ignore, worst case is sample fallback
    }
  }
}
