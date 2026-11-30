/**
 * GET /api/availability/dates?calendarId=<id>&appointmentTypeId=<id>&month=<YYYY-MM>
 * Returns available dates for an approved stylist calendar and public appointment type.
 */

import { rateLimit } from '@/lib/api/rateLimit';
import { VALID_CALENDAR_IDS } from '@/lib/data/stylists';
import {
  getAvailableDates,
  isAcuityConfigured,
  withCache,
  availabilityCacheKey,
  CacheTTL,
  getCurrentMonth,
  PUBLIC_APPOINTMENT_TYPE_ID_SET,
  type AcuityAvailabilityDate,
  type ApiResponse,
} from '@/lib/acuity';

const VALID_CALENDAR_ID_SET = new Set<number>(VALID_CALENDAR_IDS);

// CORS and security headers for API responses
const corsHeaders = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': 'https://vahair.studio',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'X-Content-Type-Options': 'nosniff',
};

const cdnCacheHeaders = {
  ...corsHeaders,
  'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
};

// Handle CORS preflight
export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

function parseStrictPositiveInt(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const calendarId = url.searchParams.get('calendarId');
  const appointmentTypeId = url.searchParams.get('appointmentTypeId');
  const month = url.searchParams.get('month') || getCurrentMonth();

  // Validate month format (YYYY-MM)
  const monthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;
  if (!monthRegex.test(month)) {
    return new Response(
      JSON.stringify({ error: 'Invalid month format. Expected YYYY-MM' }),
      { status: 400, headers: corsHeaders }
    );
  }

  if (!calendarId || !appointmentTypeId) {
    return new Response(
      JSON.stringify({ error: 'Missing calendarId or appointmentTypeId parameter' }),
      { status: 400, headers: corsHeaders }
    );
  }

  const calendarIdNum = parseStrictPositiveInt(calendarId);
  const appointmentTypeIdNum = parseStrictPositiveInt(appointmentTypeId);

  if (
    calendarIdNum === null ||
    appointmentTypeIdNum === null ||
    !VALID_CALENDAR_ID_SET.has(calendarIdNum) ||
    !PUBLIC_APPOINTMENT_TYPE_ID_SET.has(appointmentTypeIdNum)
  ) {
    return new Response(
      JSON.stringify({ error: 'Invalid calendarId or appointmentTypeId' }),
      { status: 400, headers: corsHeaders }
    );
  }

  // Best-effort abuse protection (per-instance on serverless)
  const rl = rateLimit(request, {
    key: 'api:availability:dates',
    limit: 240,
    windowMs: 60_000,
  });

  if (!rl.allowed) {
    return new Response(JSON.stringify({ error: 'Too many requests' }), {
      status: 429,
      headers: {
        ...corsHeaders,
        'Retry-After': String(rl.retryAfterSeconds ?? 60),
        'X-RateLimit-Limit': String(rl.limit),
        'X-RateLimit-Remaining': String(rl.remaining),
        'X-RateLimit-Reset': String(Math.ceil(rl.resetAtMs / 1000)),
      },
    });
  }

  if (!isAcuityConfigured()) {
    return new Response(
      JSON.stringify({
        data: [],
        cached: false,
        fallback: true,
        error: 'API not configured',
      } satisfies ApiResponse<AcuityAvailabilityDate[]>),
      {
        status: 503,
        headers: { ...corsHeaders, 'Retry-After': '300' },
      }
    );
  }

  try {
    const cacheKey = `${availabilityCacheKey(calendarIdNum, month)}:${appointmentTypeIdNum}`;

    const result = await withCache(
      cacheKey,
      async () => {
        return await getAvailableDates(calendarIdNum, appointmentTypeIdNum, month);
      },
      CacheTTL.AVAILABILITY
    );

    return new Response(
      JSON.stringify({
        data: result.data,
        cached: result.cached,
        cachedAt: result.cachedAt,
        stale: result.stale,
      } satisfies ApiResponse<AcuityAvailabilityDate[]>),
      {
        status: 200,
        headers: cdnCacheHeaders,
      }
    );
  } catch (error) {
    console.error('Error fetching available dates:', error);

    return new Response(
      JSON.stringify({
        data: [],
        cached: false,
        fallback: true,
        error: 'Service temporarily unavailable',
      } satisfies ApiResponse<AcuityAvailabilityDate[]>),
      {
        status: 503,
        headers: { ...corsHeaders, 'Retry-After': '60' },
      }
    );
  }
}
