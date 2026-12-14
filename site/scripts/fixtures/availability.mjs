import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';

// Load the actual route with the site's TS path aliases, but never load the
// network client. The tests and benchmark share the same in-process fixture.
export async function loadAvailability() {
  const src = new URL('../../src/', import.meta.url);
  const client = new URL('lib/acuity/client', src).href;
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (name.startsWith('@/')) name = new URL(name.slice(2), src).href;
      if (name.startsWith('.') && context.parentURL?.startsWith('file:')) {
        name = new URL(name, context.parentURL).href;
      }
      if (!name.startsWith(src.href)) return next(name, context);
      if (name === client || name === client + '.ts') return next(import.meta.url, context);
      if (!name.endsWith('.ts')) name += existsSync(new URL(name + '.ts')) ? '.ts' : '/index.ts';
      return { url: name, format: 'module-typescript', shortCircuit: true };
    },
  });
  try {
    const { GET } = await import('../../src/app/api/availability/next-slot/route.ts');
    const acuity = await import('../../src/lib/acuity/index.ts');
    return { GET, ...acuity };
  } finally {
    hooks.deregister();
  }
}

const types = new Map([[13484734, 88702235], [13484780, 88812396], [13484805, 88812948]]);
export const calendars = [...types.keys()];
export const calls = { types: 0, dates: 0, times: 0 };

export function request(calendar, visitor = 1) {
  return new Request('http://localhost/api/availability/next-slot?calendarId=' + calendar, {
    headers: { 'x-real-ip': '192.0.2.' + visitor },
  });
}

export const isAcuityConfigured = () => true;
export async function getCalendars() { throw new Error('Unexpected calendar lookup'); }
export async function getAppointmentTypes() {
  calls.types++;
  return calendars.map(calendar => ({
    id: types.get(calendar), active: true, private: false, calendarIDs: [calendar],
  }));
}
export async function getAvailableDates(calendar, type, month) {
  calls.dates++;
  assert.equal(type, types.get(calendar));
  const [year, number] = month.split('-').map(Number);
  const last = new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10);
  return [{ date: last }, { date: month + '-15' }, { date: month + '-01' }];
}
export async function getAvailableTimes(calendar, type, date) {
  calls.times++;
  assert.equal(type, types.get(calendar));
  return [{ time: date + 'T' + (15 + calendars.indexOf(calendar)) + ':30:00Z' }];
}
