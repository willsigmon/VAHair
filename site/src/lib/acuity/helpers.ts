/**
 * Helper functions for date/time formatting and transformations
 */

import type {
  AcuityAppointmentType,
  AcuityCalendar,
  Service,
  ServiceCategory,
  Stylist,
  NextSlot,
} from './types';
import {
  acuityBookingUrlForAppointmentType,
  acuityBookingUrlForCalendar,
} from './constants';

/**
 * Salon timezone (Rolesville, NC).
 *
 * Why this exists:
 * - Vercel/serverless often runs in UTC.
 * - Acuity returns ISO datetimes with offsets (e.g. -0500), but `Date` + `toLocale*`
 *   will convert into the server's timezone unless we explicitly set one.
 * - Without this, we can show obviously wrong times (e.g. 5:00 PM → 10:00 PM).
 */
const SALON_TIME_ZONE = 'America/New_York';

// Construct each ICU formatter once per worker, only if used. Never cache a
// formatted date: a cached appointment can change from Tomorrow to Today.
function salonFormatter(locale: string, options: Intl.DateTimeFormatOptions) {
  let formatter: Intl.DateTimeFormat;
  return (date: Date) => {
    formatter ??= new Intl.DateTimeFormat(locale, { ...options, timeZone: SALON_TIME_ZONE });
    return formatter.format(date);
  };
}

const formatYMD = salonFormatter('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' });
const formatClock = salonFormatter('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
const formatWeekday = salonFormatter('en-US', { weekday: 'long' });
const formatMonthDay = salonFormatter('en-US', { month: 'short', day: 'numeric' });

function ymdToUtcMs(ymd: string): number {
  const [y, m, d] = ymd.split('-').map((n) => Number(n));
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

// ─────────────────────────────────────────────────────────────
// Date/Time Formatting
// ─────────────────────────────────────────────────────────────

/** Format time for display (e.g., "2:00 PM") */
export function formatTime(isoString: string): string {
  const date = new Date(isoString);
  return Number.isNaN(date.getTime()) ? 'Invalid Date' : formatClock(date);
}

/** Get relative day text (Today, Tomorrow, or day name) */
export function getRelativeDay(isoString: string): string {
  const date = new Date(isoString);

  const dateYMD = formatYMD(date);
  const todayYMD = formatYMD(new Date());

  // Use UTC-midnight math based on YYYY-MM-DD strings (timezone-safe).
  const daysUntil = Math.round(
    (ymdToUtcMs(dateYMD) - ymdToUtcMs(todayYMD)) / (1000 * 60 * 60 * 24)
  );

  if (daysUntil === 0) {
    return 'Today';
  }
  if (daysUntil === 1) {
    return 'Tomorrow';
  }

  return daysUntil <= 7 ? formatWeekday(date) : formatMonthDay(date);
}

/** Create display text for next available slot */
export function formatNextSlot(isoString: string): NextSlot {
  const relativeText = getRelativeDay(isoString);
  const timeText = formatTime(isoString);

  return {
    datetime: isoString,
    displayText: `${relativeText} at ${timeText}`,
    relativeText,
  };
}

/** Get dates for the next N days */
export function getUpcomingDates(days: number): string[] {
  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    // Create a date for "now + i days" and format to salon-local YYYY-MM-DD.
    const date = new Date(Date.now() + i * 24 * 60 * 60 * 1000);
    dates.push(formatYMD(date));
  }

  return dates;
}

/** Get current month in YYYY-MM format */
export function getCurrentMonth(): string {
  return formatYMD(new Date()).slice(0, 7);
}

/** Get today's date in salon-local YYYY-MM-DD format */
export function getTodayYMD(): string {
  return formatYMD(new Date());
}

/** Get the month after a YYYY-MM string (defaults to current salon month) */
export function getNextMonth(month: string = getCurrentMonth()): string {
  const [yearStr, monthStr] = month.split('-');
  const year = Number(yearStr);
  const monthNum = Number(monthStr);
  if (!Number.isInteger(year) || !Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
    return getCurrentMonth();
  }
  const nextYear = monthNum === 12 ? year + 1 : year;
  const nextMonth = monthNum === 12 ? 1 : monthNum + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
}

// ─────────────────────────────────────────────────────────────
// Data Transformations
// ─────────────────────────────────────────────────────────────

/** Placeholder image for stylists without photos */
const PLACEHOLDER_IMAGE = '/images/placeholder-stylist.svg';

/** Transform Acuity calendar to Stylist */
export function transformCalendar(calendar: AcuityCalendar): Stylist {
  // Acuity returns image URLs starting with // (protocol-relative)
  let image = '';
  if (calendar.image && calendar.image !== 'false') {
    image = calendar.image.startsWith('//') ? `https:${calendar.image}` : calendar.image;
  }

  return {
    id: calendar.id,
    name: calendar.name,
    image: image || PLACEHOLDER_IMAGE,
    description: calendar.description || '',
    bookingUrl: acuityBookingUrlForCalendar(calendar.id),
  };
}

/** Transform Acuity appointment type to Service */
export function transformAppointmentType(apt: AcuityAppointmentType): Service {
  const normalizedName = apt.name.trim().replace(/\s+/g, ' ');
  const normalizedCategory = normalizeCategoryName(apt.category);

  return {
    id: apt.id,
    name: normalizedName,
    description: apt.description || '',
    duration: apt.duration,
    price: apt.price ? `$${apt.price}` : 'Consultation',
    category: normalizedCategory,
    bookingUrl: apt.schedulingUrl || acuityBookingUrlForAppointmentType(apt.id),
    calendarIds: Array.isArray(apt.calendarIDs) ? apt.calendarIDs : [],
  };
}

function normalizeCategoryName(category: string | null | undefined): string {
  const raw = (category ?? '').trim().replace(/\s+/g, ' ');
  if (!raw) return 'Other';

  // Canonical names we use in the site UI.
  const canonical = ['Haircuts', 'Color', 'Extras', 'Other', 'Consultation'] as const;

  // Exact match (case-insensitive)
  const exact = canonical.find((c) => c.toLowerCase() === raw.toLowerCase());
  if (exact) return exact;

  // Handle Acuity categories that were created during migration with a stylist prefix like:
  // - "Alyssa Color"
  // - "Virginia Haircuts"
  // - "Kim Extras"
  //
  // We keep the "real" category keyword, since that's what we want the user to see.
  const contained = canonical.find((c) => new RegExp(`\\b${escapeRegExp(c)}\\b`, 'i').test(raw));
  if (contained) return contained;

  return raw;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Group services by category */
export function groupServicesByCategory(services: Service[]): ServiceCategory[] {
  const categoryMap = new Map<string, Service[]>();

  services.forEach((service) => {
    const existing = categoryMap.get(service.category) || [];
    existing.push(service);
    categoryMap.set(service.category, existing);
  });

  // Convert to array and sort
  const categories: ServiceCategory[] = [];

  // Define preferred order
  const order = ['Haircuts', 'Color', 'Extras', 'Other'];

  order.forEach((categoryName) => {
    const services = categoryMap.get(categoryName);
    if (services && services.length > 0) {
      categories.push({
        name: categoryName,
        slug: categoryName.toLowerCase().replace(/\s+/g, '-'),
        services,
      });
      categoryMap.delete(categoryName);
    }
  });

  // Add any remaining categories
  categoryMap.forEach((services, name) => {
    categories.push({
      name,
      slug: name.toLowerCase().replace(/\s+/g, '-'),
      services,
    });
  });

  return categories;
}

/** Slugify category name for URL */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-');
}
