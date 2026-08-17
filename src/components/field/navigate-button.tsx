'use client';

import { Navigation } from 'lucide-react';
import { appleMapsHref, appleMapsScheme } from '@/lib/navigation';
import { useT } from '@/lib/i18n/provider';
import { buttonClass } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Hands the stop to Apple Maps.
 *
 * The href is the universal link so the button always leads somewhere, and the
 * click tries the native scheme first — on an iPad that opens the Maps app
 * directly instead of routing through Safari.
 */
export function NavigateButton({
  lat,
  lng,
  label,
  size = 'act',
}: {
  lat: number;
  lng: number;
  label?: string;
  size?: 'act' | 'touch';
}) {
  const t = useT();
  return (
    <a
      href={appleMapsHref(lat, lng)}
      onClick={(event) => {
        if (typeof window === 'undefined') return;
        const isApple = /iPad|iPhone|Macintosh/.test(window.navigator.userAgent);
        if (!isApple) return;
        event.preventDefault();
        window.location.href = appleMapsScheme(lat, lng);
      }}
      className={cn(buttonClass({ variant: 'primary', size, full: true }), 'gap-3')}
    >
      <Navigation className="size-6" aria-hidden />
      {label ?? t('field.navigate')}
    </a>
  );
}
