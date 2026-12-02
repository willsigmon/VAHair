# Virginia Page & Co. Hair Studio — vahair.studio

Next.js (App Router) + React 19 + TypeScript + Tailwind CSS 4 + shadcn/ui, deployed on Vercel.

## Commands

| Command         | Action                                       |
| :-------------- | :------------------------------------------- |
| `npm install`   | Install dependencies                         |
| `npm run dev`   | Start local dev server at `localhost:3000`   |
| `npm run build` | Build for production (+ IndexNow submission) |
| `npm run start` | Serve the production build locally           |
| `npm run lint`  | Type-check with `tsc --noEmit`               |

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
