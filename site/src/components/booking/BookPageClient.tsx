'use client';

/**
 * Interactive booking UI: stylist filter pills, "help me choose"
 * printed appointment-card questionnaire, recommendation panel,
 * and the Acuity scheduler embed.
 */
import { useEffect, useRef, useState } from 'react';
import AcuityScheduler from './AcuityScheduler';

interface StylistOption {
  id: number;
  name: string;
}

interface Props {
  stylists: StylistOption[];
  embedBaseUrl: string;
}

type ServiceKey = 'haircut' | 'color' | 'both' | 'extras';

interface Recommendation {
  name: string;
  key: string;
  service: ServiceKey;
  reason: string;
}

/** Crisp 20px single-stroke editorial SVG icons (monochrome, aria-hidden). */
function ServiceIcon({ service }: { service: ServiceKey }) {
  switch (service) {
    case 'haircut':
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="6" cy="6" r="3" />
          <circle cx="6" cy="18" r="3" />
          <path d="M20 4 8.12 15.88" />
          <path d="M14.47 14.48 20 20" />
          <path d="M8.12 8.12 12 12" />
        </svg>
      );
    case 'color':
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18.37 2.63 14 7l-1.59-1.59a2 2 0 0 0-2.82 0L8 7l9 9 1.59-1.59a2 2 0 0 0 0-2.82L17 10l4.37-4.37a2.12 2.12 0 1 0-3-3Z" />
          <path d="M9 8c-2 3-4 3.5-7 4l8 10c2-1 6-5 6-7" />
        </svg>
      );
    case 'both':
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 20 20 4" />
          <path d="M7 17 5 15" />
          <path d="M10 14 8 12" />
          <path d="M13 11 11 9" />
          <path d="M16 8 14 6" />
          <path d="M19 5 17 3" />
        </svg>
      );
    case 'extras':
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3 14.2 9.8 21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3Z" />
        </svg>
      );
  }
}

// Stylist recommendations based on service
const RECOMMENDATIONS: Record<ServiceKey, Recommendation> = {
  haircut: {
    name: 'Kim',
    key: 'kim',
    service: 'haircut',
    reason: '20 years of experience crafting the perfect cut',
  },
  color: {
    name: 'Alyssa',
    key: 'alyssa',
    service: 'color',
    reason: 'Our color specialist with an eye for stunning results',
  },
  both: {
    name: 'Virginia',
    key: 'virginia',
    service: 'both',
    reason: 'Owner & master stylist for your full transformation',
  },
  extras: {
    name: 'Virginia',
    key: 'virginia',
    service: 'extras',
    reason: 'An experienced choice for brow tinting and facial waxing',
  },
};

const SERVICE_CHOICES: readonly {
  service: ServiceKey;
  title: string;
  subtitle: string;
}[] = [
  {
    service: 'haircut',
    title: 'Haircut or Styling',
    subtitle: 'Cut, trim, blowout, or special occasion',
  },
  {
    service: 'color',
    title: 'Color Services',
    subtitle: 'Highlights, balayage, all-over color',
  },
  {
    service: 'both',
    title: 'Both Cut & Color',
    subtitle: 'Full transformation',
  },
  {
    service: 'extras',
    title: 'Waxing or Brow Tint',
    subtitle: 'Eyebrow tinting and facial waxing',
  },
];

export default function BookPageClient({ stylists, embedBaseUrl }: Props) {
  // Stylist calendar IDs (from centralized stylist data)
  const calendars: Record<string, string> = {
    all: '',
    ...Object.fromEntries(stylists.map((s) => [s.name.toLowerCase(), String(s.id)])),
  };

  const [activeStylist, setActiveStylist] = useState('all');
  const [panel, setPanel] = useState<'pills' | 'questionnaire' | 'recommendation'>('pills');
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [iframeSrc, setIframeSrc] = useState(embedBaseUrl);
  const helpButton = useRef<HTMLButtonElement>(null);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const recommendationHeading = useRef<HTMLHeadingElement>(null);
  const schedulerRef = useRef<HTMLElement>(null);
  const pendingFocus = useRef<HTMLElement | null>(null);

  function focusTarget(target: HTMLElement | null) {
    if (!target) return;
    target.focus({ preventScroll: true });
    // The page's scroll-behavior already respects reduced motion.
    target.scrollIntoView(target === schedulerRef.current
      ? { block: 'start' }
      : { block: 'nearest', behavior: 'instant' });
  }

  function changePanel(next: typeof panel, target: HTMLElement | null) {
    pendingFocus.current = target;
    setPanel(next);
  }

  // Wait for the previous panel to collapse before measuring the new focus target.
  useEffect(() => {
    focusTarget(pendingFocus.current);
    pendingFocus.current = null;
  }, [panel]);

  function closeGuide() {
    changePanel('pills', helpButton.current);
  }

  function updateScheduler(stylistKey: string) {
    const calendarId = calendars[stylistKey] || '';
    const newUrl = calendarId ? `${embedBaseUrl}&calendarID=${calendarId}` : embedBaseUrl;

    setIframeSrc(newUrl);
    setActiveStylist(stylistKey);
  }

  function selectStylist(stylistKey: string) {
    updateScheduler(stylistKey);
    focusTarget(schedulerRef.current);
  }

  function handleServiceChoice(service: ServiceKey) {
    const rec = RECOMMENDATIONS[service];
    if (!rec) return;
    setRecommendation(rec);
    changePanel('recommendation', recommendationHeading.current);
  }

  function bookRecommended() {
    if (!recommendation) return;
    updateScheduler(recommendation.key);
    changePanel('pills', schedulerRef.current);
  }

  // Check for URL params to pre-select stylist
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const stylistParam = urlParams.get('stylist');
    if (stylistParam && calendars[stylistParam]) {
      updateScheduler(stylistParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pillsHidden = panel !== 'pills';

  return (
    <div className="book-scope">
      {/* Compact Hero */}
      <section className="pt-16 pb-8 px-6 relative">
        <div className="max-w-4xl mx-auto text-center relative">
          <h1 className="display-lg mb-4" style={{ fontFamily: 'var(--font-display)' }}>
            Book Your Appointment
          </h1>
          <p className="text-lg text-[var(--color-taupe)] max-w-2xl mx-auto mb-6 leading-relaxed">
            Select your stylist, or let us help you find the perfect match.
          </p>

          <div className="max-w-2xl mx-auto mb-6">
            <p className="border border-[var(--color-gold)]/40 bg-white/80 px-5 py-3 text-sm text-[var(--color-charcoal)]">
              Want a text reminder? After entering your info, check Acuity&rsquo;s SMS reminder permission box.
              Confirmation still arrives by email.
            </p>
          </div>

          {/* Stylist quick-select buttons */}
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              data-stylist="all"
              aria-pressed={activeStylist === 'all'}
              className={`quick-book-btn filter-pill${activeStylist === 'all' ? ' active' : ''}`}
              style={pillsHidden ? { display: 'none' } : undefined}
              onClick={() => selectStylist('all')}
            >
              All Stylists
            </button>
            {stylists.map((stylist) => {
              const key = stylist.name.toLowerCase();
              return (
                <button
                  key={stylist.id}
                  type="button"
                  data-stylist={key}
                  aria-pressed={activeStylist === key}
                  aria-label={`Book appointment with ${stylist.name}`}
                  className={`quick-book-btn filter-pill${activeStylist === key ? ' active' : ''}`}
                  style={pillsHidden ? { display: 'none' } : undefined}
                  onClick={() => selectStylist(key)}
                >
                  {stylist.name}
                </button>
              );
            })}
            <button
              type="button"
              id="help-choose-btn"
              ref={helpButton}
              className="filter-pill help-choose-pill inline-flex items-center gap-1.5"
              aria-label="Help me choose a stylist"
              aria-controls="questionnaire"
              aria-expanded={panel === 'questionnaire'}
              onClick={() => panel === 'questionnaire' ? closeGuide() : changePanel('questionnaire', questionHeading.current)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <path d="M12 17h.01" />
              </svg>
              Help me choose
            </button>
          </div>

          {/* Questionnaire Panel (flat inset-gold-hairline appointment card) */}
          <div id="questionnaire" className={`mt-8${panel !== 'questionnaire' ? ' hidden' : ''}`}>
            <div className="appointment-card max-w-md mx-auto">
              <span className="eyebrow mb-2 text-center">Stylist Guide</span>
              <h2 ref={questionHeading} tabIndex={-1} className="text-2xl font-medium mb-6 text-center" style={{ fontFamily: 'var(--font-display)' }}>
                What brings you in today?
              </h2>
              <div className="grid gap-3">
                {SERVICE_CHOICES.map((choice) => (
                  <button
                    key={choice.service}
                    type="button"
                    className="service-choice"
                    data-service={choice.service}
                    onClick={() => handleServiceChoice(choice.service)}
                  >
                    <span className="choice-icon">
                      <ServiceIcon service={choice.service} />
                    </span>
                    <span className="choice-text">
                      <strong>{choice.title}</strong>
                      <small>{choice.subtitle}</small>
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                id="close-questionnaire"
                className="mt-5 inline-flex items-center justify-center gap-2 min-h-11 px-2 text-sm text-[var(--color-taupe)] hover:text-[var(--color-gold-dark)] transition-colors"
                onClick={closeGuide}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M19 12H5" />
                  <path d="m12 19-7-7 7-7" />
                </svg>
                Back to all stylists
              </button>
            </div>
          </div>

          {/* Recommendation Panel (flat inset-gold-hairline appointment card) */}
          <div id="recommendation" className={`mt-8${panel !== 'recommendation' ? ' hidden' : ''}`}>
            <div className="appointment-card max-w-md mx-auto text-center">
              <div className="w-12 h-12 mx-auto mb-4 border border-[var(--color-gold)] bg-[var(--color-cream-dark)] flex items-center justify-center text-[var(--color-gold-dark)]">
                <span id="rec-icon">
                  <ServiceIcon service={recommendation?.service ?? 'both'} />
                </span>
              </div>
              <p className="eyebrow mb-2">We recommend</p>
              <h2 id="rec-name" ref={recommendationHeading} tabIndex={-1} aria-describedby="rec-reason" className="text-3xl font-medium mb-3" style={{ fontFamily: 'var(--font-display)' }}>
                {recommendation?.name ?? 'Virginia'}
              </h2>
              <p id="rec-reason" className="text-[var(--color-taupe)] text-sm mb-6 leading-relaxed">
                {recommendation?.reason ?? 'Owner & master stylist for your full transformation'}
              </p>
              <button
                type="button"
                id="book-recommended"
                className="btn btn-primary w-full"
                onClick={bookRecommended}
              >
                Book with <span id="rec-name-btn">{recommendation?.name ?? 'Virginia'}</span>
              </button>
              <button
                type="button"
                id="see-all-stylists"
                className="mt-3 inline-flex items-center justify-center min-h-11 px-3 text-sm text-[var(--color-taupe)] hover:text-[var(--color-gold-dark)] transition-colors"
                onClick={closeGuide}
              >
                Or see all stylists
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Acuity Embed */}
      <section ref={schedulerRef} className="pb-12 px-6 bg-[var(--color-cream)]" id="scheduler" tabIndex={-1} aria-label="Appointment scheduler">
        <div className="max-w-5xl mx-auto">
          <AcuityScheduler src={iframeSrc} />
        </div>
      </section>
    </div>
  );
}
