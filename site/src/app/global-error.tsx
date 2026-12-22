'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import { SALON } from '@/lib/salon';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
    console.error('Global error boundary caught:', error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          backgroundColor: '#FAF7F2',
          color: '#2D2A26',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <main style={{ maxWidth: '34rem', textAlign: 'center' }}>
          <h1
            style={{
              fontFamily: 'Georgia, serif',
              fontWeight: 400,
              fontSize: '2.25rem',
              marginBottom: '1rem',
            }}
          >
            Something went wrong
          </h1>
          <p style={{ color: '#6B6259', lineHeight: 1.6, marginBottom: '2rem' }}>
            We had trouble displaying this page. You can try again, or call or text{' '}
            <a
              href={`tel:${SALON.phoneE164}`}
              style={{ color: '#76632B', textDecoration: 'underline' }}
            >
              {SALON.phoneDisplay}
            </a>
            .
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              backgroundColor: '#2D2A26',
              color: '#FAF7F2',
              border: '1px solid #2D2A26',
              padding: '0.875rem 2rem',
              fontSize: '0.875rem',
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              borderRadius: '6px',
              cursor: 'pointer',
            }}
          >
            Try Again
          </button>
        </main>
      </body>
    </html>
  );
}
