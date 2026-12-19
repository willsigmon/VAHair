'use client';

/**
 * Contact form that submits directly to POST /api/contact (Resend + optional Turnstile),
 * with an accessible phone/email fallback if delivery is unavailable.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Script from 'next/script';
import { track } from '@vercel/analytics';
import { SALON } from '@/lib/salon';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

type FormStatus = 'idle' | 'submitting' | 'success' | 'error';

export default function ContactForm() {
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<FormStatus>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReady, setTurnstileReady] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const submittedFrom = useRef<Element | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const turnstileContainerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  // The endpoint accepts JSON only. Never let a native GET put a message in the URL.
  useEffect(() => setReady(true), []);

  useEffect(() => {
    const feedback = feedbackRef.current;
    // Enter can submit from a field. Do not interrupt someone who has since tabbed away.
    if (feedback && (document.activeElement === document.body || document.activeElement === submittedFrom.current)) {
      feedback.focus({ preventScroll: true });
      feedback.scrollIntoView({ block: 'center' });
    }
  }, [status]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !turnstileReady) return;
    if (!turnstileContainerRef.current || !window.turnstile || widgetIdRef.current) return;

    widgetIdRef.current = window.turnstile.render(turnstileContainerRef.current, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: 'light',
      callback: (token: string) => setTurnstileToken(token),
      'expired-callback': () => setTurnstileToken(''),
      'error-callback': () => setTurnstileToken(''),
    });

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [turnstileReady]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === 'submitting') return;
    submittedFrom.current = document.activeElement;

    const formData = new FormData(e.currentTarget);
    const payload = {
      name: String(formData.get('name') ?? '').trim(),
      email: String(formData.get('email') ?? '').trim(),
      phone: String(formData.get('phone') ?? '').trim(),
      message: String(formData.get('message') ?? '').trim(),
      website: String(formData.get('website') ?? '').trim(),
      turnstileToken,
    };

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setStatus('error');
      setErrorMessage('Please complete the verification check above before sending.');
      return;
    }

    setStatus('submitting');
    setErrorMessage('');

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setStatus('error');
        setErrorMessage(
          data.error ||
            'We could not send your message right now. Please call or email the studio directly.'
        );
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.reset(widgetIdRef.current);
          setTurnstileToken('');
        }
        return;
      }

      setStatus('success');
      formRef.current?.reset();
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.reset(widgetIdRef.current);
        setTurnstileToken('');
      }
      track('Form Submit', { location: 'contact-form' });
    } catch {
      setStatus('error');
      setErrorMessage(
        'We could not reach the studio right now. Please call or email us directly.'
      );
    }
  }

  const inputClass =
    'w-full scroll-mt-10 scroll-mb-3 px-4 py-3 bg-white border border-[var(--color-taupe)] text-[var(--color-charcoal)] focus:border-[var(--color-gold-dark)] focus-visible:outline-[3px] focus-visible:outline-[var(--color-gold-dark)] focus-visible:outline-offset-2 transition-[border-color,background-color] duration-200';

  const directContact = (
    <p className="text-center text-sm text-[var(--color-taupe)]">
      <a href={`tel:${SALON.phoneE164}`} className="underline underline-offset-4">Call</a> or{' '}
      <a href={`sms:${SALON.phoneE164}`} className="underline underline-offset-4">text {SALON.phoneDisplay}</a>{' '}
      or email <a href={`mailto:${SALON.email}`} className="underline underline-offset-4">{SALON.email}</a>.
    </p>
  );

  return (
    <>
      {TURNSTILE_SITE_KEY && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={() => setTurnstileReady(true)}
        />
      )}

      {!ready && directContact}
      <form
        ref={formRef}
        id="contact-form"
        aria-labelledby="contact-heading"
        method="post"
        hidden={!ready}
        className="space-y-6"
        onSubmit={handleSubmit}
        onFocus={({ target }) => {
          // Native caret scrolling can leave the rest of the field behind the booking bar.
          if (target.matches('input, textarea')) target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }}
      >
        {/* Honeypot field to filter automated spam */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="website">Website</label>
          <input
            type="text"
            id="website"
            name="website"
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="name" className="block text-sm tracking-widest uppercase text-[var(--color-taupe)] mb-2">
              Name *
            </label>
            <input
              type="text"
              id="name"
              name="name"
              required
              maxLength={120}
              autoComplete="name"
              className={inputClass}
              style={{ fontFamily: 'var(--font-body)' }}
            />
          </div>
          <div>
            <label htmlFor="email" className="block text-sm tracking-widest uppercase text-[var(--color-taupe)] mb-2">
              Email *
            </label>
            <input
              type="email"
              id="email"
              name="email"
              required
              maxLength={254}
              autoComplete="email"
              className={inputClass}
              style={{ fontFamily: 'var(--font-body)' }}
            />
          </div>
        </div>

        <div>
          <label htmlFor="phone" className="block text-sm tracking-widest uppercase text-[var(--color-taupe)] mb-2">
            Phone
          </label>
          <input
            type="tel"
            id="phone"
            name="phone"
            maxLength={40}
            autoComplete="tel"
            className={inputClass}
            style={{ fontFamily: 'var(--font-body)' }}
          />
        </div>

        <div>
          <label htmlFor="message" className="block text-sm tracking-widest uppercase text-[var(--color-taupe)] mb-2">
            Message *
          </label>
          <textarea
            id="message"
            name="message"
            rows={5}
            required
            minLength={5}
            maxLength={4000}
            className={`${inputClass} resize-y`}
            style={{ fontFamily: 'var(--font-body)' }}
          />
        </div>

        {TURNSTILE_SITE_KEY && (
          <div className="flex justify-center">
            <div ref={turnstileContainerRef} />
          </div>
        )}

        <div className="text-center">
          <button
            type="submit"
            disabled={status === 'submitting'}
            className="btn btn-primary disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {status === 'submitting' ? 'Sending...' : 'Send Message'}
          </button>
        </div>

        {status === 'success' && (
          <div
            id="form-success"
            ref={feedbackRef}
            tabIndex={-1}
            role="status"
            aria-live="polite"
            className="appointment-card text-center py-6 px-6"
          >
            <p className="text-2xl text-[var(--color-charcoal)] mb-2" style={{ fontFamily: 'var(--font-display)' }}>
              Message received
            </p>
            <p className="text-[var(--color-taupe)]">
              Thank you for reaching out. Our team will get back to you as soon as we can.
            </p>
          </div>
        )}

        {status === 'error' && (
          <div
            id="form-error"
            ref={feedbackRef}
            tabIndex={-1}
            role="alert"
            className="bg-white border border-[var(--color-gold-dark)] p-6 text-center space-y-3"
          >
            <p className="text-[var(--color-charcoal)] font-medium">{errorMessage}</p>
            {directContact}
          </div>
        )}
      </form>
    </>
  );
}
