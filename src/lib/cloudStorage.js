import { supabase } from './supabase'

// Cache user to avoid repeated auth calls
let cachedUser = null;
let userPromise = null;

async function getUser() {
  if (cachedUser) return cachedUser;
  if (userPromise) return userPromise;
  userPromise = supabase.auth.getUser().then(({ data }) => {
    cachedUser = data?.user || null;
    userPromise = null;
    return cachedUser;
  }).catch(() => {
    userPromise = null;
    return null;
  });
  return userPromise;
}

// Listen for auth changes to update cache
supabase.auth.onAuthStateChange((event, session) => {
  cachedUser = session?.user || null;
});

export async function loadStore(storeKey) {
  const user = await getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('user_data')
    .select('data')
    .eq('user_id', user.id)
    .eq('store_key', storeKey)
    .maybeSingle()

  if (error) return null;
  return data?.data || null;
}

// Debounced save — batches rapid updates
const saveTimers = {};
const pendingSaves = {};

export async function saveStore(storeKey, storeData) {
  pendingSaves[storeKey] = storeData;

  if (saveTimers[storeKey]) clearTimeout(saveTimers[storeKey]);

  saveTimers[storeKey] = setTimeout(async () => {
    const data = pendingSaves[storeKey];
    delete pendingSaves[storeKey];
    delete saveTimers[storeKey];

    try {
      const user = await getUser();
      if (!user) return;

      await supabase
        .from('user_data')
        .upsert({
          user_id: user.id,
          store_key: storeKey,
          data,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,store_key' });

      // If this is the demo account, also sync to public demo_data table
      if (user.email === 'demo@getprodulog.com') {
        await supabase
          .from('demo_data')
          .upsert({
            store_key: storeKey,
            data,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'store_key' })
          .then(() => {})
          .catch(() => {}); // silently ignore if table doesn't exist yet
      }
    } catch (e) {
      console.warn('[cloudStorage] Save failed:', e.message);
    }
  }, 1000); // 1 second debounce
}
