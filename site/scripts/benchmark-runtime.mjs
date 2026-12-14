// Use the same Node version and machine on both revisions. No live booking calls.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { calendars, calls, loadAvailability, request } from './fixtures/availability.mjs';

const { GET, formatNextSlot, getTodayYMD } = await loadAvailability();
const median = samples => samples.toSorted((a, b) => a - b)[Math.floor(samples.length / 2)];
console.log('Node', process.version);

// Cold burst: 12 simultaneous About page visits, each requesting all three badges.
const burst = Array.from({ length: 12 }, (_, i) => calendars.map(id => GET(request(id, 100 + i))));
for (const response of await Promise.all(burst.flat())) {
  assert.equal(response.status, 200);
  assert.ok((await response.json()).data.datetime);
}
console.log('Cold burst, upstream fixture calls:', calls);

const today = Date.parse(getTodayYMD() + 'T16:30:00Z');
const slots = [0, 1, 4, 16].map(days => new Date(today + days * 86_400_000).toISOString());
const labels = [], handlers = [];
// Three warmups then 15 samples. Keep each synthetic visitor below the real rate limit.
for (let run = 0; run < 18; run++) {
  let length = 0;
  const requests = calendars.map(id => request(id, run + 1));
  const start = performance.now();
  for (let i = 0; i < 150; i++) {
    const response = await GET(requests[i % requests.length]);
    assert.equal(response.status, 200);
    length += (await response.text()).length;
  }
  const middle = performance.now();
  for (let i = 0; i < 600; i++) length += formatNextSlot(slots[i % slots.length]).displayText.length;
  const end = performance.now();
  assert.ok(length > 0);
  if (run >= 3) {
    handlers.push((middle - start) * 1000 / 150);
    labels.push((end - middle) * 1000 / 600);
  }
}
console.log('Median cached GET + body (in process):', median(handlers).toFixed(2), 'µs/request');
console.log('Median formatNextSlot:', median(labels).toFixed(2), 'µs/slot');

// Optional production-build benchmark. Never follow an absolute metadata URL off localhost.
if (process.argv.includes('--cards')) {
  const origin = 'http://127.0.0.1:3100';
  const local = path => fetch(origin + path, { redirect: 'error' });
  const paths = [];
  for (const page of ['/about', '/services', '/book', '/contact', '/faq', '/privacy', '/terms']) {
    const html = await (await local(page)).text();
    const image = html.match(/<meta property="og:image" content="([^"]+)"/);
    assert.ok(image, page);
    const url = new URL(image[1].replaceAll('&amp;', '&'));
    assert.equal(url.pathname, '/og.png');
    paths.push(url.pathname + url.search);
  }
  const first = new Map(), cold = [], warm = [];
  for (let round = 0; round < 6; round++) {
    for (const path of paths) {
      const start = performance.now();
      const response = await local(path);
      const png = Buffer.from(await response.arrayBuffer());
      (round ? warm : cold).push(performance.now() - start);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'image/png');
      assert.equal(png.readUInt32BE(16), 1200);
      assert.equal(png.readUInt32BE(20), 630);
      const digest = createHash('sha256').update(png).digest('hex');
      if (round) assert.equal(first.get(path), digest, 'Card changed on repeat request');
      else first.set(path, digest);
    }
  }
  assert.equal(new Set(first.values()).size, paths.length, 'Expected a distinct card for each page');
  console.log('Median card GET + body (loopback):', median(cold).toFixed(2), 'ms first pass,',
    median(warm).toFixed(2), 'ms repeated');
}
