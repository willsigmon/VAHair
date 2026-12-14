/**
 * GET /api/availability/next-slot?calendarId=<id>[&appointmentTypeId=<id>]
 * Returns the next available time slot for an approved stylist calendar.
 *
 * Uses getAvailableDates() first (current month + next month if empty) and
 * queries getAvailableTimes() only for the first open date.
 */

import { rateLimit } from '@/lib/api/rateLimit';
import { VALID_CALENDAR_IDS } from '@/lib/data/stylists';
import {
  getAppointmentTypes,
  getAvailableDates,
  getAvailableTimes,
  isAcuityConfigured,
  withCache,
  availabilityCacheKey,
  CacheTTL,
  formatNextSlot,
  getNextMonth,
  getTodayYMD,
  PUBLIC_APPOINTMENT_TYPE_ID_SET,
  type NextSlot,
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
  const appointmentTypeIdParam = url.searchParams.get('appointmentTypeId');

  if (!calendarId) {
    return new Response(
      JSON.stringify({ error: 'Missing calendarId parameter' }),
      { status: 400, headers: corsHeaders }
    );
  }

  const calendarIdNum = parseStrictPositiveInt(calendarId);

  if (calendarIdNum === null || !VALID_CALENDAR_ID_SET.has(calendarIdNum)) {
    return new Response(
      JSON.stringify({ error: 'Invalid calendarId' }),
      { status: 400, headers: corsHeaders }
    );
  }

  let requestedAppointmentTypeId: number | null = null;
  if (appointmentTypeIdParam !== null) {
    const parsedTypeId = parseStrictPositiveInt(appointmentTypeIdParam);
    if (parsedTypeId === null || !PUBLIC_APPOINTMENT_TYPE_ID_SET.has(parsedTypeId)) {
      return new Response(
        JSON.stringify({ error: 'Invalid appointmentTypeId' }),
        { status: 400, headers: corsHeaders }
      );
    }
    requestedAppointmentTypeId = parsedTypeId;
  }

  // Best-effort abuse protection (per-instance on serverless)
  const rl = rateLimit(request, {
    key: 'api:availability:next-slot',
    limit: 180,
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
        data: null,
        cached: false,
        fallback: true,
        error: 'API not configured',
      } satisfies ApiResponse<NextSlot | null>),
      {
        status: 503,
        headers: { ...corsHeaders, 'Retry-After': '300' },
      }
    );
  }

  try {
    const cacheKey = requestedAppointmentTypeId
      ? `${availabilityCacheKey(calendarIdNum)}:${requestedAppointmentTypeId}`
      : availabilityCacheKey(calendarIdNum);

    const result = await withCache(
      cacheKey,
      async () => {
        let targetTypeId = requestedAppointmentTypeId;

        if (!targetTypeId) {
          // The About page asks for three calendars at once. Share the catalog
          // read, not the choice of service or any of the resulting slots.
          const { data: appointmentTypes } = await withCache(
            'appointment-types:all',
            getAppointmentTypes,
            CacheTTL.IN_FLIGHT_ONLY
          );
          const basicType = appointmentTypes.find(
            (apt) =>
              apt.active &&
              !apt.private &&
              PUBLIC_APPOINTMENT_TYPE_ID_SET.has(apt.id) &&
              apt.calendarIDs.includes(calendarIdNum)
          );

          if (!basicType) {
            return null;
          }
          targetTypeId = basicType.id;
        }

        const todayYMD = getTodayYMD();
        const currentMonth = todayYMD.slice(0, 7);

        const pickFirstUpcomingDate = (dates: { date: string }[]) =>
          dates
            .map((entry) => entry.date)
            .filter((date) => date >= todayYMD)
            .sort()[0] ?? null;

        // 1) Check current month for open dates
        const currentMonthDates = await getAvailableDates(calendarIdNum, targetTypeId, currentMonth);
        let firstDate = pickFirstUpcomingDate(currentMonthDates);

        // 2) If none left in current month, check next month
        if (!firstDate) {
          const nextMonth = getNextMonth(currentMonth);
          const nextMonthDates = await getAvailableDates(calendarIdNum, targetTypeId, nextMonth);
          firstDate = pickFirstUpcomingDate(nextMonthDates);
        }

        if (!firstDate) {
          return null;
        }

        // 3) Fetch exact times only for the first available date
        const times = await getAvailableTimes(calendarIdNum, targetTypeId, firstDate);
        if (times && times.length > 0) {
          // Cache the raw ISO datetime string and format at response time.
          return times[0].time;
        }

        return null;
      },
      CacheTTL.NEXT_SLOT
    );

    const nextSlot: NextSlot | null = result.data ? formatNextSlot(result.data) : null;

    return new Response(
      JSON.stringify({
        data: nextSlot,
        cached: result.cached,
        cachedAt: result.cachedAt,
        stale: result.stale,
      } satisfies ApiResponse<NextSlot | null>),
      {
        status: 200,
        headers: cdnCacheHeaders,
      }
    );
  } catch (error) {
    console.error('Error fetching next slot:', error);

    return new Response(
      JSON.stringify({
        data: null,
        cached: false,
        fallback: true,
        error: 'Service temporarily unavailable',
      } satisfies ApiResponse<NextSlot | null>),
      {
        status: 503,
        headers: { ...corsHeaders, 'Retry-After': '60' },
      }
    );
  }
}
