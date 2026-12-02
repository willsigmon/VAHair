'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import Link from 'next/link';
import { SALON } from '@/lib/salon';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
    console.error('Route error boundary caught:', error);
  }, [error]);

  return (
    <section className="py-32 px-6 text-center">
      <div className="max-w-2xl mx-auto">
        <span className="eyebrow">Something went wrong</span>
        <h1 className="display-md mb-6" style={{ fontFamily: 'var(--font-display)' }}>
          We hit a snag loading this page
        </h1>
        <p className="text-lg text-[var(--color-taupe)] mb-10 max-w-lg mx-auto leading-relaxed">
          Please try again, or reach the studio directly at{' '}
          <a
            href={`tel:${SALON.phoneE164}`}
            className="text-[var(--color-gold-dark)] underline underline-offset-4"
          >
            {SALON.phoneDisplay}
          </a>
          .
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <button type="button" onClick={reset} className="btn btn-primary">
            Try Again
          </button>
          <Link href="/" className="btn btn-outline">
            Back to Home
          </Link>
        </div>
      </div>
    </section>
  );
}
