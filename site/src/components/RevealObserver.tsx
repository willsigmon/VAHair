'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Optional one-time below-the-fold scroll reveals, re-bound cleanly on
 * client-side route transitions. Content remains visible without JS or under
 * prefers-reduced-motion: reduce.
 */
export default function RevealObserver() {
  const pathname = usePathname();

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches || !('IntersectionObserver' in window)) return;

    const reveal = (element: Element) => {
      element.classList.remove('reveal-pending');
      element.classList.add('revealed');
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          reveal(entry.target);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.1 }
    );

    const elements = Array.from(document.querySelectorAll('[data-reveal]'));
    for (const element of elements) {
      if (element.classList.contains('revealed')) continue;
      if (element.getBoundingClientRect().top < window.innerHeight) continue;
      element.classList.add('reveal-pending');
      observer.observe(element);
    }

    const onMotionChange = () => {
      if (!motion.matches) return;
      observer.disconnect();
      document.querySelectorAll('[data-reveal].reveal-pending').forEach(reveal);
    };

    motion.addEventListener('change', onMotionChange);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', onMotionChange);
    };
  }, [pathname]);

  return null;
}
