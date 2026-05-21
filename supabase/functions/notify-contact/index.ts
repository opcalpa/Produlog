// notify-contact — fires on a Supabase Database Webhook (INSERT on
// public.contact_messages) and sends an email to NOTIFY_TARGET_EMAIL via
// Resend so the inbox owner sees new landing-page contact submissions
// without manually polling the table.
//
// Required Supabase secrets:
//   RESEND_API_KEY        — Resend API key (account-scoped, can be shared
//                           with other projects on the same Resend account)
//   NOTIFY_TARGET_EMAIL   — where to deliver the alert (e.g. hello@getprodulog.com)
//   NOTIFY_FROM_EMAIL     — verified sender; fall back to onboarding@resend.dev
//                           if the domain isn't verified yet
//   NOTIFY_WEBHOOK_SECRET — shared secret the webhook sends as a header so
//                           random callers can't trigger emails
//
// The Supabase Database Webhook UI lets you add custom HTTP headers — add
// "x-notify-secret: <value>" pointing to the same string we set in
// NOTIFY_WEBHOOK_SECRET.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

interface WebhookPayload {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table: string;
  record: { id?: string | number; email?: string; message?: string; created_at?: string } | null;
  old_record?: unknown;
  schema?: string;
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('method not allowed', { status: 405 });
  }

  // Shared-secret gate. The Supabase Database Webhook UI lets you attach
  // custom headers; we require ours match the secret stored server-side.
  const expectedSecret = Deno.env.get('NOTIFY_WEBHOOK_SECRET');
  if (expectedSecret) {
    const got = req.headers.get('x-notify-secret');
    if (got !== expectedSecret) {
      return new Response('forbidden', { status: 403 });
    }
  }

  let payload: WebhookPayload;
  try {
    payload = await req.json();
  } catch {
    return new Response('bad request', { status: 400 });
  }

  if (payload?.type !== 'INSERT' || payload?.table !== 'contact_messages' || !payload.record) {
    // Not the event we care about — acknowledge so Supabase doesn't retry.
    return new Response(JSON.stringify({ skipped: true }), { status: 200 });
  }

  const { email, message, id, created_at } = payload.record;

  const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
  const target = Deno.env.get('NOTIFY_TARGET_EMAIL') || 'hello@getprodulog.com';
  const from = Deno.env.get('NOTIFY_FROM_EMAIL') || 'onboarding@resend.dev';

  if (!RESEND_API_KEY) {
    console.error('RESEND_API_KEY not set');
    return new Response('server misconfigured', { status: 500 });
  }

  const safeEmail = escapeHtml(email || '(no email)');
  const safeMessage = escapeHtml(message || '(empty)').replace(/\n/g, '<br/>');
  const subject = `Produlog · new contact from ${email || 'unknown'}`;

  const html = `
    <div style="font-family: -apple-system, system-ui, sans-serif; max-width: 540px; padding: 16px;">
      <p style="margin: 0 0 8px; color: #6b6b6b; font-size: 13px;">New landing-page contact</p>
      <p style="margin: 0 0 16px;"><strong>From:</strong> <a href="mailto:${safeEmail}">${safeEmail}</a></p>
      <div style="border-left: 3px solid #d4ed1f; padding: 8px 14px; background: #fafafa; color: #18181b; line-height: 1.5;">
        ${safeMessage}
      </div>
      <p style="margin: 16px 0 0; color: #9b9b9b; font-size: 11px;">Row #${id ?? '?'} · ${created_at ?? ''}</p>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [target],
        reply_to: email || undefined,
        subject,
        html,
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      console.error('Resend error:', res.status, errText);
      return new Response(JSON.stringify({ error: 'send failed', detail: errText }), { status: 502 });
    }
    return new Response(JSON.stringify({ sent: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Resend fetch failed:', err);
    return new Response('email send failed', { status: 500 });
  }
});
