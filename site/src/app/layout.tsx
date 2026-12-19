import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Caveat, Cormorant_Garamond, Outfit } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import '../styles/global.css';
import '../styles/reviews-carousel.css';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ConversionTracking from '@/components/ConversionTracking';
import RevealObserver from '@/components/RevealObserver';
import { SITE_NAME, SITE_URL, DEFAULT_DESCRIPTION } from '@/lib/seo';
import WebMcpProvider from '@/components/agent/WebMcpProvider';

const displayFont = Cormorant_Garamond({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const bodyFont = Outfit({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

// Handwritten accent, used sparingly for margin notes.
const handFont = Caveat({
  subsets: ['latin'],
  variable: '--font-hand',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  manifest: '/manifest.webmanifest',
  category: 'beauty',
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
  },
  other: {
    'geo.region': 'US-NC',
    'geo.placename': 'Rolesville',
    'geo.position': '35.9232013;-78.4577758',
    ICBM: '35.9232013, -78.4577758',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FAF7F2',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="dns-prefetch" href="https://app.acuityscheduling.com" />
      </head>
      <body className={`${displayFont.variable} ${bodyFont.variable} ${handFont.variable} min-h-screen flex flex-col`}>
        {/* Skip Navigation Link (Accessibility) */}
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

        <Header />
        <main id="main-content" className="flex-grow" tabIndex={-1}>
          {children}
        </main>
        <Footer />

        <RevealObserver />
        <WebMcpProvider />
        <Analytics />
        <ConversionTracking />
        <SpeedInsights />
      </body>
    </html>
  );
}
