# VA Hair Client Care audit · December 19, 2026

**Draft for Will.** The highest-impact fixes protect messages before the contact form is ready and keep the booking path usable by keyboard. No production change. The branch preserves the [studio brand](../../brand.md), [design tokens](../../site/docs/design-tokens.json), photography, service copy, reviews, prices and Acuity destinations.

**Evidence boundary.** Read-only GETs to [vahair.studio](https://vahair.studio/): the eight HTML pages below plus [robots](https://vahair.studio/robots.txt), [sitemap](https://vahair.studio/sitemap.xml), [short guide](https://vahair.studio/llms.txt) and [full guide](https://vahair.studio/llms-full.txt) all returned 200. The extracted metadata, internal links/IDs and schema inventory matched the local `origin/main` baseline `61a4071`. Browser measurements and all interactions below are **local production builds**, not live traffic. “Fixed” means on this branch.

## Findings and before/after

| Page | Evidence before | Severity | Fix status and after |
| --- | --- | --- | --- |
| [Contact](https://vahair.studio/contact) | Without JS, the enabled form had no method or action: native [GET](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/form#method) would append the fields to the URL, not send JSON. Inspected without submitting. | High | **Fixed.** Show call, text and email until hydration. The named form has an explicit POST method; the existing JSON handler, validation and endpoint stay in place. |
| [Book](https://vahair.studio/book) | At 390px, selecting Kim scrolled her still-focused control to y = −24…22 under an 89px header. Next Tab went to Alyssa. The guide swapped out focused buttons. | High | **Fixed.** Guide steps focus their headings; Back returns to Help. Selection and Book Now focus the named scheduler. The next Tab reaches Call. Escape still returns to the menu toggle. [Focus order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) |
| [Home](https://vahair.studio/) and all inner pages | The same graph appeared on all eight pages, including legal pages. It advertised `$$`, USD, an alternate name and Wake County coverage absent from the page. The six offers and image paths didn't follow the visible three-row menu and two photos. | Medium | **Fixed.** [Homepage graph](../../site/src/app/page.tsx#L26) shares the actual photos and menu labels/anchors. Retained verified contact details, social links and fixed weekday hours. Alternating Saturdays stay in prose, not a weekly promise. No rating or service-area claim. [Google guidance](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) |
| Home | All three “Book with …” links and “Follow on Instagram” lacked their exact visible phrase in the accessible name. Extended axe also flagged `role="group"` on the review figure. | Medium | **Fixed.** Four [label-in-name](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html) mismatches → zero. New-window cues retained. Restored native figure semantics without changing any review. |
| Home, Book, Contact, shared navigation | FAQ was 30px wide, Call/Text 26/31px wide and the homepage contact links 28px tall. Without JS on mobile, no visible FAQ link; the scheduler displayed a permanent loader above its fallback. | Medium | **Fixed.** Standalone targets meet the brand's 44×44px minimum in the sampled layouts. FAQ added to footer. JS-off browsers get working links rather than inert menu, review and booking controls. The booking notice moved from 1,007px to 107px below the scheduler start at 390px. |
| Contact, Home, [FAQ](https://vahair.studio/faq) | Input borders were 1.13:1 against the section and 1.33:1 against white; contact hover gold was 2.31:1 on cream. The open FAQ focus ring touched the answer. Photo highlights weakened hero text. | Medium | **Fixed.** Existing taupe borders now measure 5.02:1 and 5.90:1; dark-gold hover 5.47:1. Inset FAQ ring. Targeted hero shadows: sampled minimum for “Rolesville, NC” at 390px 3.97 → 5.34; large “Do it.” at 1440px 2.86 → 4.37. [Non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) |
| Book and seven interior share cards | Booking metadata promised “instant booking,” contrary to the brand brief. Generated previews used generic “social preview” alt text. | Low | **Fixed.** Booking description uses real availability and call/text options. Generated [OG](https://ogp.me/) and Twitter alt text includes card title and description. All eight local images decoded at 1200×630. Existing homepage poster and video retained. |
| Home, [About](https://vahair.studio/about), [Services](https://vahair.studio/services) | Three 340px portraits each requested 640w at 390px/1×. About's first portrait was lazy despite starting at y = 430 on mobile and 586 on desktop. | Medium | **Fixed.** [Responsive sizes and loading](https://nextjs.org/docs/app/api-reference/components/image) match the grids. Only the measured LCP photos have high fetch priority: home hero and Virginia on About. Other below-fold photos remain lazy. Byte comparison below. |
| Both guides | Bare and repeated URLs, a full-guide self-link and a recommendation to crawl `/api/services` despite the robots exclusion for `/api/`. | Low | **Fixed.** [Named Markdown links](https://llmstxt.org/) to six public sources, plus the full guide from the short guide. No API dependency. All 38 name/price pairs match Services in order. |
| All eight pages, sitemap and robots | Already one canonical, one H1, one main and a working skip target per page; no missing internal targets. | Check | **Retained.** Unique titles and descriptions, matching OG URLs, valid heading order, descriptive body image alternatives and eight canonical sitemap URLs. No unnecessary redirects, robots or sitemap edits. |

**Crawl.** Home, About, Services, FAQ, Book, Contact, [Privacy](https://vahair.studio/privacy) and [Terms](https://vahair.studio/terms): 163 → 171 internal HTML link occurrences (one new footer FAQ link per page), **zero broken before and after**. All 14 fragments resolve: eight skip links, three scheduler links and three service sections. Clicking the menu rows locally at both sizes placed the right headings below the header. No duplicate IDs. All JSON-LD parsed: 10 → **3** blocks after dropping seven redundant graphs. FAQPage questions and answers match all three Services disclosures and all nine FAQ disclosures, including the three shared questions.

**Measurements.** Chromium at 1×, same viewport and assets, before/after. Identified LCP elements with PerformanceObserver before forcing below-fold image decode for a like-for-like `encodedBodySize` comparison. The three homepage stylist photos at 390px dropped from 62,954 to 26,875 bytes (384w, **57% fewer**); the same set on About did too. On Services, Alyssa's 280px portrait at 1440px dropped from 18,726 to 8,308 bytes. These are image bytes, not a page-speed or field LCP claim. Hero estimates compare text colors to the background under sampled letter strokes, retaining shadows, at widths 320, 390, 768, 1024, 1440 and 1920. They do not certify every crop.

## Same-thread self-audit: three defects fixed during review

1. **Booking scroll race** — [BookPageClient.tsx:182–204](../../site/src/components/booking/BookPageClient.tsx#L182) and [226–230](../../site/src/components/booking/BookPageClient.tsx#L226). The first patch measured before the recommendation collapsed. At 390px with normal motion the scheduler ended at y = −214 in Chromium and Firefox. Back could leave Help at −122 in Chromium or 34 in WebKit. Defer focus until the panel changes; both targets now start at y = 112 in all three engines.
2. **Feedback missed implicit submission** — [ContactForm.tsx:43–58](../../site/src/components/ContactForm.tsx#L43) and [80–83](../../site/src/components/ContactForm.tsx#L80). Enter from Email left focus there in all three engines. A bottom-aligned error also touched the mobile bar. Track the submitting control, respect users who moved elsewhere, and center feedback. Intercepted 503 retained the message; retry success cleared it and focused confirmation.
3. **Focused message partially covered** — [ContactForm.tsx:145–176](../../site/src/components/ContactForm.tsx#L145). At 390px the textarea spanned y = 713…866; the bar began at 771. Scroll margins alone still failed. Nearest-edge scrolling now exposes each field and outline; retested by Tab at 320, 390, 768 and 1440px in all three engines.

## Verification

Run in `site/` using local Playwright browsers and no service credentials. Start the server in one terminal and run the tests in another.

| Command | Result |
| --- | --- |
| `npm ci --no-audit --no-fund` | Passed, 56 packages installed; manifests and lock unchanged. |
| `npm run lint` | Passed, `tsc --noEmit`. |
| `npm run build` | Passed, Next.js 16.4.6, 22/22 static outputs. |
| `npm run start -- --hostname 127.0.0.1 --port 3100` | Local production server ready. |
| `SITE_URL=http://127.0.0.1:3100 npm run test:seo` | 23 passed, none skipped; local services API used the expected no-credentials fallback. |
| `SITE_URL=http://127.0.0.1:3100 npm run test:browser` | Passed: all eight mobile pages, axe, overflow, menu/Escape, four Acuity fixtures and JS-off checks. |
| `SITE_URL=http://127.0.0.1:3100 node --test scripts/client-care.test.mjs` | [Three new checks](../../site/scripts/client-care.test.mjs) passed on five consecutive runs: local crawl/JSON-LD/guides, booking focus and intercepted contact recovery. |
| `node --test scripts/availability.test.mjs scripts/conversion-tracking.test.mjs` | 8 passed. Node emitted its experimental TypeScript stripping warning. |
| `git diff origin/main --check` (repo root) | Passed. |

**Additional local checks.** Chromium 156, Firefox 157 and WebKit 27.2: eight pages × five widths (320, 390, 768, 1024, 1440) × three engines = 120 layouts with no horizontal overflow, failed image decode, missing image alt or undersized standalone target. Inline prose links excluded from the standalone size check. All 57 keyboard checkpoints per engine passed, including normal and reduced motion at 390px. Extended axe (WCAG 2 A/AA, 2.1 A/AA, 2.2 AA and best practices) at 390 and 1440px: no reported violations across 16 page states; also clean on intercepted contact errors and success. Automated contrast checks had incomplete results, addressed separately by sampling and visual review.

**Limits and remaining review.** No real Acuity booking, Turnstile challenge, email/SMS delivery, payment, search submission or production write. Third-party iframe contents, physical devices and assistive-technology speech were not certified. No claim of rankings, search features, live performance or complete WCAG conformance. The optional source-style scan was unchanged: 0 accessibility findings and 119 style observations, including a sentence-case error for the approved “Hair Color” heading ([services/page.tsx:77](../../site/src/app/services/page.tsx#L77)); preserved the client's wording. Screenshots were inspected in-thread, not independently scored.

**Open PRs.** At launch and recheck, [#14 Sentry](https://github.com/willsigmon/VAHair/pull/14) and [draft #3](https://github.com/willsigmon/VAHair/pull/3) were the only open PRs. File intersection: **none**. No edits to dependencies, Next/Vercel configuration, error/instrumentation files, IndexNow, or their other changed paths. New tests are standalone to avoid editing the shared package scripts.

## Screenshot index

Local Chromium viewport captures at 1× with reduced motion. Scrolled states show the changed area. External requests were blocked; the retry screen uses a synthetic response.

| Page or state | Desktop 1440×1000 | Mobile 390×844 |
| --- | --- | --- |
| Home hero | [1440px](screens-2026-12-19/home-1440.jpg) | [390px](screens-2026-12-19/home-390.jpg) |
| Home stylist CTA | [1440px](screens-2026-12-19/stylists-1440.jpg) | [390px](screens-2026-12-19/stylists-390.jpg) |
| About portrait | [1440px](screens-2026-12-19/about-1440.jpg) | [390px](screens-2026-12-19/about-390.jpg) |
| Services menu | [1440px](screens-2026-12-19/services-1440.jpg) | [390px](screens-2026-12-19/services-390.jpg) |
| FAQ open with focus | [1440px](screens-2026-12-19/faq-1440.jpg) | [390px](screens-2026-12-19/faq-390.jpg) |
| Booking guide | [1440px](screens-2026-12-19/book-1440.jpg) | [390px](screens-2026-12-19/book-390.jpg) |
| Contact fields | [1440px](screens-2026-12-19/contact-1440.jpg) | [390px](screens-2026-12-19/contact-390.jpg) |
| Contact recovery | [1440px](screens-2026-12-19/contact-retry-1440.jpg) | [390px](screens-2026-12-19/contact-retry-390.jpg) |
| Privacy | [1440px](screens-2026-12-19/privacy-1440.jpg) | [390px](screens-2026-12-19/privacy-390.jpg) |
| Terms | [1440px](screens-2026-12-19/terms-1440.jpg) | [390px](screens-2026-12-19/terms-390.jpg) |
| Shared FAQ link on Terms | [1440px](screens-2026-12-19/footer-1440.jpg) | [390px](screens-2026-12-19/footer-390.jpg) |

## Branch diff

`git diff origin/main --stat` (including this report and screenshots):

```text
 AGENTS.md                                          |   2 +
 docs/audits/client-care-seo-2026-12-19.md          | 118 ++++++++++++++
 docs/audits/screens-2026-12-19/about-1440.jpg      | Bin 0 -> 112825 bytes
 docs/audits/screens-2026-12-19/about-390.jpg       | Bin 0 -> 43378 bytes
 docs/audits/screens-2026-12-19/book-1440.jpg       | Bin 0 -> 77874 bytes
 docs/audits/screens-2026-12-19/book-390.jpg        | Bin 0 -> 37039 bytes
 docs/audits/screens-2026-12-19/contact-1440.jpg    | Bin 0 -> 39036 bytes
 docs/audits/screens-2026-12-19/contact-390.jpg     | Bin 0 -> 21096 bytes
 .../screens-2026-12-19/contact-retry-1440.jpg      | Bin 0 -> 46227 bytes
 .../screens-2026-12-19/contact-retry-390.jpg       | Bin 0 -> 29377 bytes
 docs/audits/screens-2026-12-19/faq-1440.jpg        | Bin 0 -> 64769 bytes
 docs/audits/screens-2026-12-19/faq-390.jpg         | Bin 0 -> 35215 bytes
 docs/audits/screens-2026-12-19/footer-1440.jpg     | Bin 0 -> 77946 bytes
 docs/audits/screens-2026-12-19/footer-390.jpg      | Bin 0 -> 24675 bytes
 docs/audits/screens-2026-12-19/home-1440.jpg       | Bin 0 -> 112120 bytes
 docs/audits/screens-2026-12-19/home-390.jpg        | Bin 0 -> 36236 bytes
 docs/audits/screens-2026-12-19/privacy-1440.jpg    | Bin 0 -> 77677 bytes
 docs/audits/screens-2026-12-19/privacy-390.jpg     | Bin 0 -> 40413 bytes
 docs/audits/screens-2026-12-19/services-1440.jpg   | Bin 0 -> 117774 bytes
 docs/audits/screens-2026-12-19/services-390.jpg    | Bin 0 -> 39628 bytes
 docs/audits/screens-2026-12-19/stylists-1440.jpg   | Bin 0 -> 154889 bytes
 docs/audits/screens-2026-12-19/stylists-390.jpg    | Bin 0 -> 40614 bytes
 docs/audits/screens-2026-12-19/terms-1440.jpg      | Bin 0 -> 79529 bytes
 docs/audits/screens-2026-12-19/terms-390.jpg       | Bin 0 -> 40917 bytes
 site/scripts/client-care.test.mjs                  | 171 +++++++++++++++++++++
 site/src/app/about/page.tsx                        |  11 +-
 site/src/app/book/page.tsx                         |   5 +-
 site/src/app/contact/page.tsx                      |   6 +-
 site/src/app/layout.tsx                            |  73 ---------
 site/src/app/page.tsx                              |  97 +++++++++---
 site/src/app/services/page.tsx                     |   6 +-
 site/src/components/ContactForm.tsx                |  65 +++++---
 site/src/components/Footer.tsx                     |   1 +
 site/src/components/Header.tsx                     |   9 +-
 site/src/components/ReviewsCarousel.tsx            |   3 +-
 site/src/components/booking/BookPageClient.tsx     |  53 +++++--
 site/src/lib/agent-text.ts                         |  34 ++--
 site/src/lib/salon.ts                              |   3 +-
 site/src/lib/seo.ts                                |   2 +-
 site/src/styles/global.css                         |  34 ++++
 40 files changed, 529 insertions(+), 164 deletions(-)
```
