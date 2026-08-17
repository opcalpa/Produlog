import { useEffect, useState } from 'react';

// Polls /version.json and returns true once the shipped build id differs from
// the one this tab was loaded with — i.e. a newer version has deployed while
// the tab stayed open. UpdateToast turns that into a "reload" nudge.
//
// Design notes:
// - Silent in dev: there is no /version.json (Vite emits it only on build), so
//   the fetch 404s and we stay false. You don't nag yourself while coding.
// - No-store fetch so a cached response can't hide a fresh deploy.
// - Polls on an interval AND when the tab regains focus (a returning user is
//   exactly who benefits) — but stops polling once an update is detected.
// - Every failure path is a no-op; a flaky network never shows a false nudge.

const POLL_MS = 5 * 60 * 1000; // 5 min — a deploy that just landed is picked up within one focus/interval.

export default function useVersionCheck() {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    const current = import.meta.env.VITE_BUILD_ID;
    // No build id (unexpected) → nothing to compare against.
    if (!current) return undefined;

    let cancelled = false;
    let timer = null;

    async function check() {
      if (cancelled || updateReady) return;
      try {
        const res = await fetch(`/version.json?_=${current}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data && data.v && data.v !== current) {
          setUpdateReady(true);
        }
      } catch {
        // offline / 404 in dev / malformed — stay quiet.
      }
    }

    check();
    timer = setInterval(check, POLL_MS);
    const onFocus = () => check();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [updateReady]);

  return updateReady;
}
