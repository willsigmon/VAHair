/**
 * POST /api/contact
 * Delivers website contact form messages via Resend with optional
 * Cloudflare Turnstile verification, strict Origin check, IP rate limiting,
 * honeypot spam filtering, and structured fallback data on misconfiguration.
 */

import { rateLimit } from '@/lib/api/rateLimit';
import { SALON } from '@/lib/salon';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const RESEND_API_URL = 'https://api.resend.com/emails';
const UPSTREAM_TIMEOUT_MS = 8000;

const ALLOWED_ORIGINS = new Set<string>([
  'https://vahair.studio',
  'https://www.vahair.studio',
]);

const baseHeaders = {
  'Content-Type': 'application/json',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

const fallbackContact = {
  phone: SALON.phoneDisplay,
  phoneE164: SALON.phoneE164,
  email: SALON.email,
};

function isLoopbackHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;

  if (ALLOWED_ORIGINS.has(origin)) return true;

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  // Allow same-host HTTPS requests (e.g., Vercel preview deployments)
  const requestHost = (
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    ''
  )
    .split(',')[0]
    ?.trim()
    .toLowerCase();

  if (
    parsedOrigin.protocol === 'https:' &&
    requestHost &&
    parsedOrigin.host.toLowerCase() === requestHost
  ) {
    return true;
  }

  // Allow local loopback requests when the server itself is accessed on loopback
  if (
    (parsedOrigin.protocol === 'http:' || parsedOrigin.protocol === 'https:') &&
    isLoopbackHost(parsedOrigin.hostname) &&
    requestHost &&
    (requestHost.startsWith('localhost:') ||
      requestHost === 'localhost' ||
      requestHost.startsWith('127.0.0.1:') ||
      requestHost === '127.0.0.1')
  ) {
    return true;
  }

  return false;
}

function getClientIp(request: Request): string | undefined {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0]?.trim() || undefined;
  return request.headers.get('x-real-ip')?.trim() || undefined;
}

async function verifyTurnstile(token: string, remoteIp?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const body = new URLSearchParams({
      secret,
      response: token,
    });
    if (remoteIp) {
      body.set('remoteip', remoteIp);
    }

    const response = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: controller.signal,
    });

    if (!response.ok) return false;
    const data = (await response.json()) as { success?: boolean };
    return data.success === true;
  } catch (error) {
    console.error('Turnstile verification error:', error);
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export async function POST(request: Request) {
  // 1) Strict Origin check (CSRF / cross-site abuse protection)
  if (!isAllowedOrigin(request)) {
    return new Response(
      JSON.stringify({
        error: 'Forbidden request origin.',
        fallback: fallbackContact,
      }),
      { status: 403, headers: baseHeaders }
    );
  }

  // 2) IP rate limiting (5 submissions per 15 minutes per IP)
  const rl = rateLimit(request, {
    key: 'api:contact',
    limit: 5,
    windowMs: 15 * 60_000,
  });

  if (!rl.allowed) {
    return new Response(
      JSON.stringify({
        error: 'Too many messages sent recently. Please try again shortly or call the studio.',
        fallback: fallbackContact,
      }),
      {
        status: 429,
        headers: {
          ...baseHeaders,
          'Retry-After': String(rl.retryAfterSeconds ?? 900),
          'X-RateLimit-Limit': String(rl.limit),
          'X-RateLimit-Remaining': String(rl.remaining),
          'X-RateLimit-Reset': String(Math.ceil(rl.resetAtMs / 1000)),
        },
      }
    );
  }

  // 3) Parse JSON body safely
  let rawBody: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Invalid JSON object');
    }
    rawBody = parsed as Record<string, unknown>;
  } catch {
    return new Response(
      JSON.stringify({ error: 'Invalid request payload.', fallback: fallbackContact }),
      { status: 400, headers: baseHeaders }
    );
  }

  // 4) Honeypot trap: silently accept bot submissions without sending email
  const honeypot = typeof rawBody.website === 'string' ? rawBody.website.trim() : '';
  if (honeypot.length > 0) {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: baseHeaders,
    });
  }

  // 5) Field validation
  const name = typeof rawBody.name === 'string' ? rawBody.name.trim() : '';
  const email = typeof rawBody.email === 'string' ? rawBody.email.trim() : '';
  const phone = typeof rawBody.phone === 'string' ? rawBody.phone.trim() : '';
  const message = typeof rawBody.message === 'string' ? rawBody.message.trim() : '';
  const turnstileToken =
    typeof rawBody.turnstileToken === 'string' ? rawBody.turnstileToken.trim() : '';

  if (name.length < 1 || name.length > 120) {
    return new Response(
      JSON.stringify({ error: 'Please enter your name (up to 120 characters).' }),
      { status: 400, headers: baseHeaders }
    );
  }

  if (!EMAIL_RE.test(email) || email.length > 254) {
    return new Response(
      JSON.stringify({ error: 'Please enter a valid email address.' }),
      { status: 400, headers: baseHeaders }
    );
  }

  if (phone.length > 40) {
    return new Response(
      JSON.stringify({ error: 'Please enter a shorter phone number.' }),
      { status: 400, headers: baseHeaders }
    );
  }

  if (message.length < 5 || message.length > 4000) {
    return new Response(
      JSON.stringify({ error: 'Please enter a message between 5 and 4,000 characters.' }),
      { status: 400, headers: baseHeaders }
    );
  }

  // 6) Cloudflare Turnstile verification (enforced when TURNSTILE_SECRET_KEY is configured)
  if (process.env.TURNSTILE_SECRET_KEY) {
    if (!turnstileToken) {
      return new Response(
        JSON.stringify({ error: 'Please complete the verification check and try again.' }),
        { status: 400, headers: baseHeaders }
      );
    }

    const verified = await verifyTurnstile(turnstileToken, getClientIp(request));
    if (!verified) {
      return new Response(
        JSON.stringify({ error: 'Verification failed. Please try again.' }),
        { status: 400, headers: baseHeaders }
      );
    }
  }

  // 7) Deliver via Resend (graceful 503 with phone/email fallback if unconfigured)
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    return new Response(
      JSON.stringify({
        error: 'Online message delivery is temporarily unavailable. Please call or email the studio directly.',
        fallback: fallbackContact,
      }),
      { status: 503, headers: baseHeaders }
    );
  }

  const fromEmail =
    process.env.CONTACT_FROM_EMAIL || 'Virginia Page & Co. Website <onboarding@resend.dev>';
  const toEmail = process.env.CONTACT_TO_EMAIL || SALON.email;

  const textBody = [
    `Name: ${name}`,
    `Email: ${email}`,
    `Phone: ${phone || 'Not provided'}`,
    '',
    'Message:',
    message,
  ].join('\n');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const resendResponse = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: sanitizeHeaderValue(email),
        subject: `Website Inquiry from ${sanitizeHeaderValue(name)}`,
        text: textBody,
      }),
      signal: controller.signal,
    });

    if (!resendResponse.ok) {
      const errorText = await resendResponse.text();
      console.error(`Resend API error ${resendResponse.status}: ${errorText}`);
      return new Response(
        JSON.stringify({
          error: 'We could not deliver your message right now. Please call or email the studio directly.',
          fallback: fallbackContact,
        }),
        { status: 502, headers: baseHeaders }
      );
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: baseHeaders,
    });
  } catch (error) {
    console.error('Contact email delivery error:', error);
    return new Response(
      JSON.stringify({
        error: 'We could not deliver your message right now. Please call or email the studio directly.',
        fallback: fallbackContact,
      }),
      { status: 503, headers: baseHeaders }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
