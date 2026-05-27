// Surfaces the cloud-save status (from src/lib/cloudStorage.js) to React,
// merged with the browser's online/offline state. Drives the app-bar
// SaveStatusIndicator. Offline always wins over saving/saved because a
// queued write can't reach Supabase while the connection is down.

import { useSyncExternalStore, useEffect, useState } from 'react';
import { subscribeSaveStatus, getSaveStatusSnapshot } from '../lib/cloudStorage';

export default function useSaveStatus() {
  const snap = useSyncExternalStore(
    subscribeSaveStatus,
    getSaveStatusSnapshot,
    getSaveStatusSnapshot,
  );

  const [online, setOnline] = useState(
    () => (typeof navigator !== 'undefined' ? navigator.onLine : true),
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Offline overrides the optimistic saving/saved/idle display. An errored
  // write is most likely caused by being offline, so fold it in too.
  const state = online ? snap.state : 'offline';

  return { state, lastSavedAt: snap.lastSavedAt, online };
}
