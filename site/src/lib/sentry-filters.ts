import type { ErrorEvent } from '@sentry/nextjs';

export const SENTRY_CLIENT_TAG = 'virginia-page';
export const SENTRY_TIER_TAG = '3';
export const SENTRY_SAMPLE_RATE = 1.0;
export const SENTRY_TRACES_SAMPLE_RATE = 0.05;

export const SENTRY_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  stackFrameVariables: false,
};

export const SENTRY_INITIAL_SCOPE = {
  tags: {
    client: SENTRY_CLIENT_TAG,
    tier: SENTRY_TIER_TAG,
  },
};

export const SENTRY_IGNORE_ERRORS: Array<string | RegExp> = [
  'ResizeObserver loop limit exceeded',
  'ResizeObserver loop completed with undelivered notifications',
  'Non-Error promise rejection captured',
  /^Script error\.?$/,
  /Hydration failed because/,
  /There was an error while hydrating/,
  /Text content does not match server-rendered HTML/,
  /Minified React error #(418|423|425)/,
  /AbortError/,
];

export const SENTRY_DENY_URLS: Array<string | RegExp> = [
  /extensions\//i,
  /^chrome(-extension)?:\/\//i,
  /^moz-extension:\/\//i,
  /^safari(-web)?-extension:\/\//i,
  /googletagmanager\.com/i,
  /connect\.facebook\.net/i,
  /static\.cloudflareinsights\.com/i,
];

const BOT_USER_AGENT_RE =
  /bot|crawler|spider|crawling|headlesschrome|lighthouse|pagespeed|prerender/i;

export function sentryBrowserBeforeSend(event: ErrorEvent): ErrorEvent | null {
  if (typeof window !== 'undefined') {
    const hostname = window.location?.hostname ?? '';
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.endsWith('.local')
    ) {
      return null;
    }

    const userAgent = window.navigator?.userAgent ?? '';
    if (BOT_USER_AGENT_RE.test(userAgent)) {
      return null;
    }
  }

  return event;
}
