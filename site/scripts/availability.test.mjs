import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { calendars, calls, loadAvailability, request } from './fixtures/availability.mjs';

const { GET, clearAllCache, clearCache, formatNextSlot, formatTime, getTodayYMD, withCache } =
  await loadAvailability();

beforeEach(() => {
  clearAllCache();
  Object.assign(calls, { types: 0, dates: 0, times: 0 });
});

test('salon time, day labels and DST use New York dates, not the server timezone', t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-03-08T04:59:00Z') });
  assert.equal(getTodayYMD(), '2026-03-07');
  for (const [datetime, relativeText, time] of [
    ['2026-03-08T04:59:00Z', 'Today', '11:59 PM'],
    ['2026-03-08T07:00:00Z', 'Tomorrow', '3:00 AM'],
    ['2026-03-14T15:30:00Z', 'Saturday', '11:30 AM'],
    ['2026-03-15T15:30:00Z', 'Mar 15', '11:30 AM'],
  ]) {
    assert.deepEqual(formatNextSlot(datetime), { datetime, relativeText, displayText: relativeText + ' at ' + time });
  }
  t.mock.timers.tick(60_000);
  assert.equal(getTodayYMD(), '2026-03-08');
  assert.equal(formatNextSlot('2026-03-08T07:00:00Z').relativeText, 'Today');
  assert.equal(formatTime('2026-11-01T01:30:00-0400'), '1:30 AM');
  assert.equal(formatTime('2026-11-01T01:30:00-0500'), '1:30 AM');
  assert.equal(formatTime('not a date'), 'Invalid Date');
});

test('concurrent About page visits share lookups without mixing stylist slots or caching labels', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-15T04:59:00Z') });
  const responses = await Promise.all([...calendars, ...calendars].map(id => GET(request(id))));
  const payloads = await Promise.all(responses.map(response => response.json()));
  assert.deepEqual(calls, { types: 1, dates: 3, times: 3 });
  assert.deepEqual(payloads.slice(0, 3), payloads.slice(3));
  assert.deepEqual(payloads.slice(0, 3).map(p => p.data.displayText), [
    'Tomorrow at 10:30 AM', 'Tomorrow at 11:30 AM', 'Tomorrow at 12:30 PM',
  ]);
  t.mock.timers.tick(60_000);
  const hit = await (await GET(request(calendars[0]))).json();
  assert.equal(hit.cached, true);
  assert.equal(hit.data.displayText, 'Today at 10:30 AM');
  assert.deepEqual(calls, { types: 1, dates: 3, times: 3 });
});

test('clearing the cache also detaches the in-flight catalog and does not retain it after a read', async () => {
  const first = GET(request(calendars[0]));
  clearAllCache();
  const second = GET(request(calendars[0]));
  const responses = await Promise.all([first, second]);
  assert.deepEqual(responses.map(response => response.status), [200, 200]);
  assert.equal(calls.types, 2);
  await GET(request(calendars[1]));
  assert.equal(calls.types, 3);
});

test('explicit service lookups share only their own key and still enforce the public allowlist', async () => {
  const base = request(calendars[0]);
  const typed = id => new Request(base.url + '&appointmentTypeId=' + id);
  assert.equal((await GET(typed(88812446))).status, 400);
  assert.deepEqual(calls, { types: 0, dates: 0, times: 0 });
  const results = await Promise.all([GET(base), GET(typed(88702235)), GET(typed(88702235))]);
  assert.deepEqual(results.map(r => r.status), [200, 200, 200]);
  assert.deepEqual(calls, { types: 1, dates: 2, times: 2 });
});

test('a failed refresh is shared, preserves stale metadata and permits a retry', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 });
  t.mock.method(console, 'warn', () => {});
  const error = new Error('offline fixture');
  let count = 0;
  const load = () => withCache('errors', async () => { count++; throw error; }, 100);
  await Promise.all([assert.rejects(load(), error), assert.rejects(load(), error)]);
  assert.equal(count, 1);
  await withCache('errors', async () => 'original', 100);
  t.mock.timers.tick(100);
  const stale = await Promise.all([load(), load()]);
  assert.equal(count, 2);
  assert.deepEqual(stale[0], {
    data: 'original', cached: true, stale: true, cachedAt: '1970-01-01T00:00:01.000Z',
  });
  assert.deepEqual(stale[1], stale[0]);
  assert.deepEqual(await withCache('errors', async () => 'fresh', 100), { data: 'fresh', cached: false });
});

test('invalidation prevents a late completion from overwriting a newer value', async () => {
  for (const clear of [clearCache, clearAllCache]) {
    const old = Promise.withResolvers();
    const first = withCache('race', () => old.promise, 60_000);
    clear('race');
    await withCache('race', async () => 'new', 60_000);
    old.resolve('old');
    assert.equal((await first).data, 'old');
    assert.equal((await withCache('race', async () => 'unexpected', 60_000)).data, 'new');
    clearAllCache();
  }
});

test('a successful empty result remains cacheable and the oldest entry is evicted at capacity', async () => {
  const load = key => withCache(key, async () => null, 60_000);
  assert.deepEqual(await load('empty'), { data: null, cached: false });
  assert.equal((await load('empty')).cached, true);
  for (let i = 0; i < 200; i++) await load('key:' + i);
  assert.equal((await load('key:0')).cached, true);
  assert.equal((await load('empty')).cached, false);
});
