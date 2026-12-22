# Virginia Page & Co. Hair Studio — vahair.studio

Next.js (App Router) + React 19 + TypeScript + Tailwind CSS 4 + shadcn/ui, deployed on Vercel.

## Commands

| Command         | Action                                       |
| :-------------- | :------------------------------------------- |
| `npm install`   | Install dependencies                         |
| `npm run dev`   | Start local dev server at `localhost:3000`   |
| `npm run build` | Build for production locally |
| `npm run start` | Serve the production build locally           |
| `npm run lint`  | Type-check with `tsc --noEmit`               |
| `npm run bench:runtime` | Benchmark the availability handler with an in-process Acuity fixture |

### Comparing runtime performance

Use Node 24 and the same machine and benchmark scripts on both revisions. No
booking credentials are needed. `node --test scripts/availability.test.mjs`
checks cache behavior, slot isolation and salon-local time boundaries.

- `npm run bench:runtime` counts fixture reads for 12 simultaneous visits to the
  three-stylist About page. It then times the cached handler including response
  body reads, and separately times date formatting. These are not network timings.
- For share images, run `npm run build` and `npm start -- -H 127.0.0.1 -p 3100`
  in a clean checkout without booking credentials. In a second shell, run
  `npm run bench:runtime -- --cards`. It checks the seven interior pages' PNGs
  and measures full local HTTP responses, first pass and repeats separately.
  Restart the server between trials to reset the per-process image cache.

To compare booking against the pre-optimization commit from `site/`, run the
same fixture on an isolated copy of the old route, then on the current one.
This leaves a small source snapshot in the ignored `.cache/` directory. It
does not check out another branch or require the Acuity client.

```sh
mkdir -p ../.cache
before=$(mktemp -d ../.cache/next-slot.XXXXXX)
git -C .. archive 259e9da:site src/app/api/availability/next-slot src/lib/acuity \
  src/lib/api/rateLimit.ts src/lib/data/stylists.ts ':(exclude)src/lib/acuity/client.ts' | tar -x -C "$before"
git -C .. archive HEAD:site scripts/benchmark-runtime.mjs scripts/fixtures/availability.mjs | tar -x -C "$before"
node "$before/scripts/benchmark-runtime.mjs"
npm run bench:runtime
```

## Structure

- `src/app/` — routes (pages, API route handlers, dynamic `/og.png`)
- `src/components/` — React components (`ui/` holds shadcn/ui primitives)
- `src/lib/acuity/` — Acuity Scheduling API client, cache, helpers
- `src/lib/data/stylists.ts` — single source of truth for stylists
- `src/styles/global.css` — Tailwind 4 + brand design tokens
- `public/scripts/animations.js` — vanilla JS animation engine (re-runs per full page load)
- `public/share/` — homepage share animation (`og-v1.mp4`, 1200×630, 5.5 s loop) and its poster (`og-v1.jpg`), wired as `og:video` / `og:image` in `src/lib/seo.ts`. Link scrapers cache these hard, so bump the version in the filename when either changes.

## Environment

Optional Acuity API credentials (API routes fall back to static data without them):

```
ACUITY_USER_ID=...
ACUITY_API_KEY=...
```

## Error monitoring (Sentry)

- Project: `virginia-page` (org: `will-sigmon-media-company`, US region).
- Environment variables:
  - `NEXT_PUBLIC_SENTRY_DSN`: required to enable browser error reporting.
  - `SENTRY_DSN`: optional server/edge DSN override (falls back to `NEXT_PUBLIC_SENTRY_DSN`). When no DSN is set, Sentry stays disabled without breaking builds or pages.
  - `SENTRY_AUTH_TOKEN`: optional build-time token for uploading source maps and creating releases.
- Sampling and privacy: error sample rate is 1.0, trace sample rate is 0.05, default PII collection is disabled (`dataCollection` disables user info, cookies, HTTP headers/bodies, query params, and stack frame variables), and session replay, profiling, and logs are disabled.
- Filtering (`src/lib/sentry-filters.ts`): drops events from `localhost`, `127.0.0.1`, `.local`, common bots/crawlers/Lighthouse, browser extensions, third-party tag/analytics scripts, and common ResizeObserver, hydration, Script error, and AbortError noise.
- Alert routing: alerts route to Cody, not email.
