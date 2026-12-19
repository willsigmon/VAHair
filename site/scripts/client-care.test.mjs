// Run after next build + next start. Do not follow production links or send real forms.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { chromium } from 'playwright';

const base = new URL(process.env.SITE_URL || 'http://127.0.0.1:3100');
assert.ok(base.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a local server');
const site = 'https://vahair.studio';
const paths = ['/', '/about', '/services', '/book', '/contact', '/faq', '/privacy', '/terms'];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
after(() => browser.close());

async function localPage(t, javaScriptEnabled = true) {
  const context = await browser.newContext({
    javaScriptEnabled, reducedMotion: 'reduce', serviceWorkers: 'block',
    baseURL: base.origin, viewport: { width: 390, height: 844 },
  });
  t.after(() => context.close());
  await context.route('**/*', route => {
    const request = route.request();
    return request.method() === 'GET' && new URL(request.url()).origin === base.origin
      ? route.continue() : route.abort();
  });
  return context.newPage();
}

async function read(path) {
  const response = await fetch(base.origin + path, { redirect: 'error' });
  assert.equal(response.status, 200, path);
  return response.text();
}

async function assertFocusInView(locator) {
  const visible = await locator.evaluate(el => {
    const { top, bottom } = el.getBoundingClientRect();
    const header = document.querySelector('#header').getBoundingClientRect();
    const bar = document.querySelector('.mobile-booking-bar').getBoundingClientRect();
    return el === document.activeElement && top > header.bottom && bottom < bar.top;
  });
  assert.ok(visible, `${locator} should have focus between the fixed header and booking bar`);
}

test('crawl public HTML, fragments, structured data and crawler guides without JavaScript', async t => {
  const page = await localPage(t, false);
  const sitemap = await page.evaluate(xml => {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    return Array.from(doc.querySelectorAll('loc'), el => el.textContent);
  }, await read('/sitemap.xml'));
  assert.deepEqual(sitemap.sort(), paths.map(path => path === '/' ? site : site + path).sort());
  const robots = await read('/robots.txt');
  assert.ok(robots.includes('Sitemap: ' + site + '/sitemap.xml'));
  assert.match(robots, /^Disallow: \/api\/$/m);

  const targets = new Map();
  const links = [];
  let blocks = 0;
  for (const path of paths) {
    assert.equal((await page.goto(path)).status(), 200, path);
    assert.equal(new URL(page.url()).pathname, path);
    const { ids, hrefs, schemas, og, menu, mismatches } = await page.evaluate(() => ({
      ids: Array.from(document.querySelectorAll('[id]'), el => el.id),
      hrefs: Array.from(document.links, el => el.href),
      schemas: Array.from(document.querySelectorAll('script[type="application/ld+json"]'), el => JSON.parse(el.textContent)),
      og: document.querySelector('meta[property="og:url"]')?.content,
      menu: Array.from(document.querySelectorAll('a.price-row'), a =>
        [a.pathname + a.hash, a.querySelector('.price-name').firstChild.textContent]),
      mismatches: Array.from(document.querySelectorAll('a[aria-label]'))
        .filter(a => !a.ariaLabel.toLowerCase().includes(a.textContent.trim().toLowerCase()))
        .map(a => a.textContent.trim()),
    }));
    assert.deepEqual(mismatches, [], path + ' visible link labels belong in accessible names');
    assert.equal(og, path === '/' ? site : site + path);
    const imageAlt = await page.locator('meta[property="og:image:alt"]').getAttribute('content');
    assert.equal(imageAlt, await page.locator('meta[name="twitter:image:alt"]').getAttribute('content'));
    if (path !== '/') assert.ok(imageAlt.includes(await page.title()), path + ' card title');
    assert.equal(await page.locator('main#main-content h1').count(), 1);
    assert.ok(await page.locator('a[href="/faq"]:visible').count(), path + ' visible FAQ link');
    assert.equal(await page.locator('.menu-toggle:visible, .reviews-controls:visible, .filter-pill:visible, #acuity-loader:visible').count(), 0);
    assert.equal(ids.length, new Set(ids).size, path + ' duplicate IDs');
    targets.set(path, new Set(ids));
    for (const href of hrefs) {
      const url = new URL(href);
      if ([base.origin, site].includes(url.origin)) links.push({ path, url });
    }
    blocks += schemas.length;
    const salon = schemas.flatMap(s => s['@graph'] ?? []).find(s => s['@type'].includes('HairSalon'));
    if (path === '/') {
      assert.ok(salon && menu.length, 'Homepage salon and menu');
      for (const key of ['priceRange', 'areaServed', 'alternateName', 'currenciesAccepted', 'aggregateRating']) {
        assert.ok(!(key in salon), key);
      }
      assert.deepEqual(salon.hasOfferCatalog.itemListElement.map(item => [item.url, item.name]),
        menu.map(([link, name]) => [site + link, name]));
    } else {
      assert.equal(salon, undefined, path + ' repeated homepage salon');
    }
    if (path === '/contact') {
      assert.equal(await page.locator('#contact-form').getAttribute('method'), 'post');
      assert.ok(await page.locator('#contact-form').isHidden());
      assert.ok(await page.locator('main a[href^="sms:"]').isVisible());
    }
  }
  for (const { path, url } of links) {
    const ids = targets.get(url.pathname);
    assert.ok(ids && (!url.hash || ids.has(decodeURIComponent(url.hash.slice(1)))), path + ' -> ' + url.href);
  }
  t.diagnostic(`${targets.size} pages; ${links.length} internal links (${links.filter(l => l.url.hash).length} fragments); 0 broken; ${blocks} JSON-LD blocks parsed`);

  for (const path of ['/llms.txt', '/llms-full.txt']) {
    const text = await read(path);
    const urls = [...text.matchAll(/^- \[[^\]]+\]\(([^)]+)\)/gm)].map(match => match[1]);
    const expected = sitemap.filter(url => ![site + '/privacy', site + '/terms'].includes(url));
    if (path === '/llms.txt') expected.push(site + '/llms-full.txt');
    assert.deepEqual(urls.sort(), expected.sort(), path);
    assert.ok(!text.includes(site + '/api/'));
  }
});

test('keyboard focus follows the booking guide, selection and scheduler link', async t => {
  const page = await localPage(t);
  await page.goto('/book');
  await page.locator('.scheduler-fallback').waitFor();
  const enter = async (from, to) => {
    await page.locator(from).press('Enter');
    await page.locator(to + ':focus').waitFor({ timeout: 3000 });
    if (to !== '#scheduler' && to !== '.menu-close') await assertFocusInView(page.locator(to));
  };
  await enter('#help-choose-btn', '#questionnaire h2');
  await enter('#close-questionnaire', '#help-choose-btn');
  await enter('#help-choose-btn', '#questionnaire h2');
  await enter('[data-service="haircut"]', '#rec-name');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await enter('#book-recommended', '#scheduler');
  await page.waitForFunction(() => {
    const top = document.querySelector('#scheduler').getBoundingClientRect().top;
    return Math.abs(top - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)) < 2;
  }, null, { timeout: 3000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.keyboard.press('Tab');
  assert.ok(await page.locator('.booking-help a[href^="tel:"]:focus').count());
  await enter('[data-stylist="alyssa"]', '#scheduler');
  await enter('.btn-header-cta', '#scheduler');
  await enter('.menu-toggle', '.menu-close');
  await enter('dialog a[href="#scheduler"]', '#scheduler');
});

test('contact feedback stays usable after a failed request and retry (intercepted)', async t => {
  const page = await localPage(t);
  let calls = 0;
  await page.route('/api/contact', route => route.fulfill(
    ++calls === 1 ? { status: 503, json: { ok: false } } : { json: { ok: true } }
  ));
  await page.goto('/contact');
  const form = page.getByRole('form', { name: 'Drop Us a Line' });
  await form.getByLabel('Name').fill('Local test');
  await form.getByLabel('Email').fill('fixture@example.invalid');
  const message = form.getByLabel('Message');
  await form.getByLabel('Phone').focus();
  await page.keyboard.press('Tab');
  await assertFocusInView(message);
  await message.fill('Local test only');
  const submit = form.getByRole('button', { name: 'Send Message' });
  for (const [state, control] of [['error', form.getByLabel('Email')], ['success', submit]]) {
    await control.press('Enter');
    const feedback = page.locator('#form-' + state + ':focus');
    await feedback.waitFor({ timeout: 3000 });
    await assertFocusInView(feedback);
    assert.equal(await message.inputValue(), state === 'error' ? 'Local test only' : '');
  }
  assert.equal(calls, 2);
});
