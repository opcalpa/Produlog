import { supabase } from './supabase'

export async function loadStore(storeKey) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data, error } = await supabase
    .from('user_data')
    .select('data')
    .eq('user_id', user.id)
    .eq('store_key', storeKey)
    .maybeSingle()

  if (error) return null
  return data?.data || null
}

export async function saveStore(storeKey, storeData) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return

  await supabase
    .from('user_data')
    .upsert({
      user_id: user.id,
      store_key: storeKey,
      data: storeData,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,store_key' })
}
