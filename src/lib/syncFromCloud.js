import { loadStore } from './cloudStorage';
import { migrateStoredMetaKeys } from './categoryMetaKeys';
import useTableStore from '../store/useTableStore';
import useImageStore from '../store/useImageStore';
import useProfileStore from '../store/useProfileStore';
import useCatalogPageStore from '../store/useCatalogPageStore';

const STORE_KEYS = [
  { key: 'produlog-data', store: useTableStore, fields: ['headers', 'rows', 'categoryImages', 'categoryDescriptions'] },
  { key: 'produlog-images', store: useImageStore, fields: ['folders'] },
  { key: 'produlog-profile', store: useProfileStore, fields: null }, // all fields
  { key: 'produlog-catalog-pages', store: useCatalogPageStore, fields: ['specialPages', 'pageOrder', 'documentStyles', '_nextId'] },
];

/**
 * Sync data from Supabase cloud to local stores.
 * Called once after authentication.
 * Strategy: Cloud wins if local is empty/default. Local wins if both have data.
 */
export async function syncFromCloud() {
  const results = [];

  for (const { key, store, fields } of STORE_KEYS) {
    try {
      const cloudData = await loadStore(key);
      if (!cloudData) continue;

      // Lager 2-migrering på MOLNVÄGEN. Hydreringen i useTableStore migrerar
      // det som lästes från disk, men molndata sätts direkt med setState och
      // hade annars gått förbi: en användare vars molnkopia fortfarande är
      // namn-nycklad skulle på en ny enhet få kategoribilder och -beskrivningar
      // som tyst inte matchar något. Migreringen är idempotent, så den kostar
      // ingenting för data som redan är roll-nycklad.
      if (key === 'produlog-data' && cloudData.headers) {
        const migrated = migrateStoredMetaKeys(cloudData.headers, {
          categoryDescriptions: cloudData.categoryDescriptions,
          categoryImages: cloudData.categoryImages,
        });
        if (migrated.changed) {
          cloudData.categoryDescriptions = migrated.categoryDescriptions;
          cloudData.categoryImages = migrated.categoryImages;
        }
      }

      const localRaw = localStorage.getItem(key);
      const localData = localRaw ? JSON.parse(localRaw) : null;

      // If local has no data, use cloud data
      const localIsEmpty = !localData || (key === 'produlog-data' && (!localData.rows || localData.rows.length === 0));

      if (localIsEmpty) {
        // Apply cloud data to store
        if (fields) {
          const update = {};
          for (const f of fields) {
            if (cloudData[f] !== undefined) update[f] = cloudData[f];
          }
          if (Object.keys(update).length > 0) {
            store.setState(update);
          }
        } else {
          // Profile store: set all fields
          const state = store.getState();
          const update = {};
          for (const [k, v] of Object.entries(cloudData)) {
            if (k in state && typeof state[k] !== 'function') {
              update[k] = v;
            }
          }
          if (Object.keys(update).length > 0) {
            store.setState(update);
          }
        }

        // Also update localStorage so next load is instant
        localStorage.setItem(key, JSON.stringify(cloudData));
        results.push({ key, source: 'cloud' });
      } else {
        results.push({ key, source: 'local' });
      }
    } catch (err) {
      console.warn(`[sync] Failed to sync ${key}:`, err);
      results.push({ key, source: 'error', error: err });
    }
  }

  return results;
}
