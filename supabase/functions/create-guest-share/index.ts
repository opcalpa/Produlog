import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { getCorsHeaders, jsonResponse } from "../_shared/cors.ts"
import { userIdFromAuth, checkGuestUsage, recordGuestUsage } from "../_shared/usage.ts"
import { guestIdFromRequest } from "../_shared/guards.js"
import {
  GUEST_SHARE_LIMITS, GUEST_SHARE_TTL_MS, makeShareId, validateGuestShareBody,
} from "../_shared/guestShare.js"

// create-guest-share — en gäst skapar en delningslänk utan konto (kort
// `adopt-guest-share-link`, väg B, Calles beslut 2026-11-04).
//
// Inloggade går som förut via RPC:n publish_shared_catalog; den här funktionen
// är BARA gästens väg och nekar ett anrop med användare.
//
// Tak: 1 länk per IP och vecka (`edge_fn_usage`, fn = create-guest-share),
// globalt 500 i månaden. Bokförs FÖRE skrivningen, samma regel som ingest-store:
// ett misslyckat försök kostar ändå kvot, annars går taket att sondera runt.
//
// Badgen ("Made with Produlog, create yours") är alltid på för en gästlänk:
// priset för gratis. Att stänga av den är kontots förmån.

const VERSION = 'create-guest-share:v1'
const USAGE_KEY = 'create-guest-share'

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: getCorsHeaders(req) })
  if (req.method !== 'POST') return jsonResponse(req, { error: 'Method not allowed' }, 405)

  if (userIdFromAuth(req)) {
    return jsonResponse(req, { error: 'Signed-in users publish through the account.', reason: 'member' }, 400)
  }

  let body: unknown
  try { body = await req.json() } catch { return jsonResponse(req, { error: 'Invalid JSON body' }, 400) }
  const v = validateGuestShareBody(body) as Record<string, unknown>
  if (v.error) return jsonResponse(req, { error: v.error, reason: 'invalid' }, 400)

  const identity = await guestIdFromRequest(
    req,
    Deno.env.get('GUEST_ID_SALT') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
  )
  const admin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  )

  const over = await checkGuestUsage(admin, USAGE_KEY, identity, GUEST_SHARE_LIMITS)
  if (over) {
    // `reason` översätts av klienten; texten är bara reserven.
    return jsonResponse(req, {
      error: 'You can make one free link a week. Create a free account for more.',
      reason: over.status === 429 ? 'guest-share-quota' : 'unavailable',
      guest: true, signup: true, version: VERSION,
    }, over.status)
  }
  await recordGuestUsage(admin, USAGE_KEY, identity)

  const rnd = crypto.getRandomValues(new Uint8Array(14))
  const id = makeShareId(v.brandName as string, rnd)
  const expiresAt = new Date(Date.now() + GUEST_SHARE_TTL_MS).toISOString()

  const { error } = await admin.from('shared_catalogs').insert({
    id,
    owner_id: null,
    guest_key: v.guestKey,
    team_id: null,
    title: v.title,
    snapshot: v.snapshot,
    expires_at: expiresAt,
    show_powered_by: true,
    og_title: v.ogTitle,
  })
  if (error) {
    console.error('[create-guest-share] insert failed', error)
    return jsonResponse(req, { error: 'Could not create the link.', reason: 'unavailable', version: VERSION }, 500)
  }

  return jsonResponse(req, { id, expiresAt, version: VERSION })
})
