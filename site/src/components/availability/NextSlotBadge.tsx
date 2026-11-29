'use client';

/**
 * Displays next available time slot for a stylist in a calm, WCAG AA hairline pill.
 */
import { useEffect, useState } from 'react';
import type { NextSlot } from '@/lib/acuity/types';

interface Props {
  calendarId: number;
  className?: string;
}

type BadgeStatus = 'loading' | 'available' | 'unavailable';

const CACHE_DURATION = 30 * 1000; // 30 seconds
const cache = new Map<number, { data: NextSlot | null; timestamp: number }>();
const pending = new Map<number, Promise<NextSlot | null>>();

async function fetchNextSlot(calendarId: number, signal?: AbortSignal): Promise<NextSlot | null> {
  const cached = cache.get(calendarId);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }

  const inflight = pending.get(calendarId);
  if (inflight) {
    return inflight;
  }

  const promise = (async () => {
    try {
      const response = await fetch(`/api/availability/next-slot?calendarId=${calendarId}`, { signal });

      if (!response.ok) {
        return null;
      }

      const result = await response.json();

      if (result.error || result.fallback) {
        return result.data;
      }

      cache.set(calendarId, { data: result.data, timestamp: Date.now() });
      return result.data;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return null;
      return null;
    } finally {
      pending.delete(calendarId);
    }
  })();

  pending.set(calendarId, promise);
  return promise;
}

export default function NextSlotBadge({ calendarId, className = '' }: Props) {
  const [status, setStatus] = useState<BadgeStatus>('loading');
  const [slot, setSlot] = useState<NextSlot | null>(null);

  useEffect(() => {
    if (!Number.isInteger(calendarId) || calendarId <= 0) {
      setStatus('unavailable');
      return;
    }

    const controller = new AbortController();

    fetchNextSlot(calendarId, controller.signal).then((slotData) => {
      if (controller.signal.aborted) return;

      if (slotData && slotData.displayText) {
        setSlot(slotData);
        setStatus('available');
      } else {
        setStatus('unavailable');
      }
    });

    return () => {
      controller.abort();
    };
  }, [calendarId]);

  return (
    <div
      className={`next-slot-badge inline-flex items-center min-h-7 px-3 py-1 border border-[var(--color-blush)] bg-[var(--color-cream)] text-xs tabular-nums ${className}`.trim()}
      data-calendar-id={calendarId}
    >
      {status === 'loading' && (
        <span className="inline-flex items-center gap-2 text-[var(--color-taupe)]">
          <span className="w-2 h-2 rounded-full bg-[var(--color-blush)]" aria-hidden="true" />
          <span>Checking availability…</span>
        </span>
      )}

      {status === 'available' && (
        <span className="inline-flex items-center gap-2 text-[var(--color-gold-dark)] font-medium">
          <span className="w-2 h-2 rounded-full bg-[var(--color-gold-dark)]" aria-hidden="true" />
          <span>Next open: {slot?.displayText ?? '—'}</span>
        </span>
      )}

      {status === 'unavailable' && (
        <span className="inline-flex items-center gap-2 text-[var(--color-taupe)]">
          <span className="w-2 h-2 rounded-full bg-[var(--color-taupe)]/40" aria-hidden="true" />
          <span>Check availability</span>
        </span>
      )}
    </div>
  );
}
