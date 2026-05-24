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
  const displayDate = created_at
    ? new Date(created_at).toLocaleString('sv-SE', { dateStyle: 'medium', timeStyle: 'short' })
    : '';

  // Brand-locked editorial template — recreates Produlog's "vertical bars +
  // wordmark" logo in pure HTML/CSS (no image hosting needed, works in all
  // clients) and pulls in Fraunces + Inter Tight + JetBrains Mono via Google
  // Fonts where supported (Apple Mail, iOS, modern Gmail), with safe system
  // fallbacks for Outlook / Gmail-strips-style. Acid #d4ed1f on the logo
  // bars matches the brand; deep-olive #5a6a0c is used for body rules and
  // CTAs because acid yellow has poor contrast as a small accent on light.
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${escapeHtml(subject)}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;1,9..144,400&family=Inter+Tight:wght@400;500;600&family=JetBrains+Mono:wght@500;600&display=swap');
  body, table, td, p, h1, a { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
  a { color: inherit; }
  @media only screen and (max-width: 600px) {
    .pl-card { width: 100% !important; }
    .pl-pad { padding-left: 28px !important; padding-right: 28px !important; }
    .pl-h1  { font-size: 28px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#e8e4d8;font-family:'Inter Tight',-apple-system,BlinkMacSystemFont,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#18181b;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#e8e4d8;">
  <tr><td align="center" style="padding:36px 16px;">
    <table role="presentation" class="pl-card" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#fafaf7;border:1px solid #d8d3c4;">

      <!-- LOGO (vertical bars + wordmark recreated in HTML) -->
      <tr><td class="pl-pad" style="padding:44px 56px 0 56px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
          <tr>
            <td style="width:4px;background:#d4ed1f;line-height:0;font-size:0;">&nbsp;</td>
            <td style="width:14px;line-height:0;font-size:0;">&nbsp;</td>
            <td style="font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:18px;font-weight:600;letter-spacing:-0.02em;color:#18181b;line-height:1;padding:4px 0;">produlog</td>
            <td style="width:14px;line-height:0;font-size:0;">&nbsp;</td>
            <td style="width:4px;background:#d4ed1f;line-height:0;font-size:0;">&nbsp;</td>
          </tr>
        </table>
      </td></tr>

      <!-- Hairline under logo -->
      <tr><td class="pl-pad" style="padding:32px 56px 0 56px;">
        <div style="height:1px;background:#d8d3c4;line-height:1px;font-size:0;">&nbsp;</div>
      </td></tr>

      <!-- Eyebrow + heading -->
      <tr><td class="pl-pad" style="padding:28px 56px 0 56px;">
        <p style="margin:0 0 12px 0;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#6f6f78;">New landing-page contact</p>
        <h1 class="pl-h1" style="margin:0 0 32px 0;font-family:'Fraunces',Georgia,'Times New Roman',serif;font-style:italic;font-size:34px;line-height:1.15;font-weight:400;color:#18181b;letter-spacing:-0.01em;">Someone wants to talk.</h1>
      </td></tr>

      <!-- Meta rows -->
      <tr><td class="pl-pad" style="padding:0 56px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td width="92" style="padding:12px 0;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#6f6f78;vertical-align:top;">From</td>
            <td style="padding:12px 0;font-family:'Inter Tight',-apple-system,Helvetica,Arial,sans-serif;font-size:15px;color:#18181b;"><a href="mailto:${safeEmail}" style="color:#18181b;text-decoration:underline;text-decoration-color:#5a6a0c;text-decoration-thickness:1px;text-underline-offset:3px;">${safeEmail}</a></td>
          </tr>
          <tr><td colspan="2" style="border-top:1px solid #ece8db;line-height:1px;font-size:0;">&nbsp;</td></tr>
          <tr>
            <td width="92" style="padding:12px 0;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#6f6f78;vertical-align:top;">Received</td>
            <td style="padding:12px 0;font-family:'Inter Tight',-apple-system,Helvetica,Arial,sans-serif;font-size:15px;color:#18181b;">${escapeHtml(displayDate)}</td>
          </tr>
        </table>
      </td></tr>

      <!-- Message label -->
      <tr><td class="pl-pad" style="padding:28px 56px 12px 56px;">
        <p style="margin:0;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#6f6f78;">Message</p>
      </td></tr>

      <!-- Message body -->
      <tr><td class="pl-pad" style="padding:0 56px 36px 56px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="border-left:2px solid #5a6a0c;padding:6px 0 6px 20px;font-family:'Fraunces',Georgia,'Times New Roman',serif;font-size:17px;line-height:1.65;color:#18181b;">${safeMessage}</td>
          </tr>
        </table>
      </td></tr>

      <!-- CTA -->
      <tr><td class="pl-pad" style="padding:0 56px 44px 56px;">
        <a href="mailto:${safeEmail}" style="display:inline-block;background:#18181b;color:#fafaf7;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;font-weight:500;letter-spacing:0.22em;text-transform:uppercase;text-decoration:none;padding:15px 26px;">Reply</a>
      </td></tr>

      <!-- Footer -->
      <tr><td class="pl-pad" style="border-top:1px solid #ece8db;padding:24px 56px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#a0a0a8;">Produlog · Stockholm</td>
            <td align="right" style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:9px;color:#c0c0b6;letter-spacing:0.06em;">Row ${id ?? '?'}</td>
          </tr>
        </table>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `Produlog <${from}>`,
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
