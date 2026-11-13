import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// Kort profile-drawer-everywhere-and-polished: who is signed in, for the profile
// button (initial) and the drawer's head (name + e-mail). One subscription per
// mounted user of the hook; the auth client caches the session, so this is cheap.
function shape(user) {
  if (!user) return null;
  const name = String(user.user_metadata?.display_name || '').trim();
  const email = String(user.email || '').trim();
  return { id: user.id, name, email, initial: initialOf(name || email) };
}

export function initialOf(text) {
  const c = String(text || '').trim().charAt(0);
  return c ? c.toUpperCase() : '·';
}

export default function useCurrentUser() {
  const [user, setUser] = useState(null);
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) setUser(shape(data?.session?.user)); }).catch(() => {});
    const { data } = supabase.auth.onAuthStateChange((_e, session) => { if (alive) setUser(shape(session?.user)); });
    return () => { alive = false; data?.subscription?.unsubscribe?.(); };
  }, []);
  return user;
}
