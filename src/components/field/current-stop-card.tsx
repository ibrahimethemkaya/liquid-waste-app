'use client';

import Link from 'next/link';
import { MapPin, ArrowRight } from 'lucide-react';
import type { BoardStop } from '@/db/queries/routes';
import { AssetBadge, StatusPill } from '@/components/ui/badge';
import { NavigateButton } from './navigate-button';
import { buttonClass } from '@/components/ui/button';
import { useLocale, useT } from '@/lib/i18n/provider';
import { formatDuration } from '@/lib/time';
import { cn, formatNumber } from '@/lib/utils';

/**
 * The stop the driver is going to next, and the only thing on this screen that
 * matters at a glance through a windshield.
 *
 * It is the progress strip at full size: the sequence number sits in a solid
 * high-vis tab down the left edge, which is the same shape and the same colour
 * logic as the small strips on the dispatcher's board. One product, two scales.
 */
export function CurrentStopCard({ stop }: { stop: BoardStop }) {
  const t = useT();
  const locale = useLocale();
  const onSite = stop.status === 'on_site';

  return (
    <article className="overflow-hidden rounded-lg border-2 border-steel bg-raised shadow-panel">
      <div className="flex">
        <div
          className={cn(
            'flex w-16 shrink-0 flex-col items-center justify-center gap-1 border-r-2 sm:w-[5.5rem]',
            onSite ? 'border-onsite bg-onsite-soft' : 'border-steel bg-hivis',
          )}
        >
          <span className={cn('eyebrow', onSite ? 'text-onsite' : 'text-on-hivis/70')}>
            {t('field.stop')}
          </span>
          <span
            className={cn(
              'data text-f-display font-bold leading-none sm:text-f-huge',
              onSite ? 'text-ink' : 'text-on-hivis',
            )}
          >
            {stop.sequence}
          </span>
        </div>

        <div className="min-w-0 flex-1 p-3 sm:p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="eyebrow">{onSite ? t('field.youAreHere') : t('field.nextUp')}</p>
              <h2 className="mt-0.5 text-f-lead font-extrabold leading-tight tracking-tight sm:text-f-title">
                {stop.customerName}
              </h2>
              <p className="mt-1 text-f-body font-medium text-ink-muted">{stop.siteName}</p>
            </div>
            <StatusPill status={stop.status} size="lg" />
          </div>

          <p className="mt-3 flex items-start gap-2 text-f-body leading-snug">
            <MapPin className="mt-0.5 size-5 shrink-0 text-ink-faint" aria-hidden />
            {stop.siteAddress}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <AssetBadge type={stop.assetType} size="lg" />
            <span className="data rounded-sm border border-line bg-base px-2 py-1 text-f-small font-semibold">
              {t('common.gallonsShort', { value: formatNumber(stop.capacityGallons, locale) })}
            </span>
            <span className="text-f-small text-ink-muted">{stop.serviceTypeName}</span>
            <span className="data text-f-small text-ink-faint">
              {formatDuration(stop.durationMin, t)}
            </span>
          </div>

          {stop.adminNotes ? (
            <p className="mt-3 rounded-md border border-hivis/40 bg-hivis-soft px-3 py-2.5 text-f-body leading-snug">
              {stop.adminNotes}
            </p>
          ) : null}
        </div>
      </div>

      {/* Side by side where there is room; stacked on a phone, with Navigate
          on top because that is the one a driver hits while still rolling. */}
      <div className="grid gap-2 border-t border-line bg-base p-3 sm:grid-cols-[1fr_auto] sm:gap-3">
        <NavigateButton lat={stop.siteLat} lng={stop.siteLng} />
        <Link
          href={`/field/job/${stop.id}`}
          className={cn(buttonClass({ variant: 'steel', size: 'act' }), 'gap-2 px-8 sm:w-auto')}
        >
          {onSite ? t('field.continue') : t('field.openJob')}
          <ArrowRight className="size-5" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
