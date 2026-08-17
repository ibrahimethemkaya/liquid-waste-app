'use client';

import { Phone, X, Pencil, Archive, Navigation } from 'lucide-react';
import type { MapSite } from '@/db/queries/sites';
import { AssetBadge } from '@/components/ui/badge';
import { GateCode } from '@/components/ui/gate-code';
import { Button } from '@/components/ui/button';
import { useLocale, useT } from '@/lib/i18n/provider';
import { formatNumber, formatPhone, telHref } from '@/lib/utils';
import { appleMapsHref } from '@/lib/navigation';

/**
 * What a marker opens. Same panel on both surfaces; the edit and archive
 * actions simply are not rendered for a driver — not disabled, not hidden by
 * CSS. A control that does not exist cannot be poked at with a devtools panel.
 */
export function SiteDetailPanel({
  site,
  mode,
  onClose,
  onEdit,
  onArchive,
}: {
  site: MapSite;
  mode: 'admin' | 'field';
  onClose: () => void;
  onEdit?: () => void;
  onArchive?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const isField = mode === 'field';
  const phone = formatPhone(site.contactPhone);
  const tel = telHref(site.contactPhone);

  return (
    <aside
      /* A phone has no room for a side rail, so the panel becomes a sheet
         over the bottom of the map — the half of the screen a thumb reaches. */
      className={
        isField
          ? 'absolute inset-x-0 bottom-0 z-20 flex max-h-[70dvh] flex-col overflow-y-auto rounded-t-lg border-t border-line bg-raised shadow-panel md:static md:max-h-none md:h-full md:w-full md:rounded-none md:border-t-0 md:shadow-none'
          : 'absolute inset-x-0 bottom-0 z-20 flex max-h-[70dvh] flex-col overflow-y-auto rounded-t-lg border-t border-line bg-raised shadow-panel md:static md:h-full md:max-h-none md:w-[22rem] md:shrink-0 md:rounded-none md:border-l md:border-t-0 md:shadow-none'
      }
    >
      <header className="flex items-start gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="eyebrow truncate">{site.customerName}</p>
          <h2
            className={
              isField
                ? 'mt-0.5 text-f-lead font-bold leading-tight tracking-tight'
                : 'mt-0.5 text-lead font-bold leading-tight tracking-tight'
            }
          >
            {site.name}
          </h2>
          <p className={isField ? 'data mt-1 text-f-small text-ink-muted' : 'data mt-1 text-tiny text-ink-muted'}>
            {site.accountNo}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('map.closeDetails')}
          className="grid size-8 shrink-0 place-items-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      </header>

      <div className="flex-1 px-4 py-4">
        <p className="eyebrow">{t('map.address')}</p>
        <p className={isField ? 'mt-1 text-f-body leading-snug' : 'mt-1 text-body leading-snug'}>
          {site.address}
        </p>
        <a
          href={appleMapsHref(site.lat, site.lng)}
          className="mt-2 inline-flex items-center gap-1.5 text-small font-semibold text-enroute underline-offset-4 hover:underline"
        >
          <Navigation className="size-3.5" aria-hidden />
          {t('map.openInMaps')}
        </a>

        <div className="mt-5">
          <p className="eyebrow">{t('asset.tanks')}</p>
          <ul className="mt-2 space-y-2">
            {site.assets.map((asset) => (
              <li
                key={asset.id}
                className="rounded-md border border-line bg-base px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <AssetBadge type={asset.assetType} size={isField ? 'lg' : 'sm'} />
                  <span className={isField ? 'data text-f-small font-semibold' : 'data text-small font-semibold'}>
                    {t('common.gallonsShort', { value: formatNumber(asset.capacityGallons, locale) })}
                  </span>
                </div>
                {asset.label ? (
                  <p className={isField ? 'mt-1.5 text-f-small text-ink-muted' : 'mt-1 text-tiny text-ink-muted'}>
                    {asset.label}
                  </p>
                ) : null}
                {asset.notes ? (
                  <p className={isField ? 'mt-1 text-f-small leading-snug' : 'mt-1 text-tiny leading-snug text-ink-muted'}>
                    {asset.notes}
                  </p>
                ) : null}
              </li>
            ))}
            {site.assets.length === 0 ? (
              <li className="text-small text-ink-faint">{t('asset.noTanks')}</li>
            ) : null}
          </ul>
        </div>

        {site.accessNotes ? (
          <div className="mt-5">
            <p className="eyebrow">{t('map.gettingIn')}</p>
            <p
              className={
                isField
                  ? 'mt-1.5 rounded-md border border-hivis/35 bg-hivis-soft px-3 py-2.5 text-f-body leading-snug'
                  : 'mt-1.5 rounded-md border border-hivis/30 bg-hivis-soft px-3 py-2 text-body leading-snug'
              }
            >
              {site.accessNotes}
            </p>
          </div>
        ) : null}

        <div className="mt-5">
          <p className="eyebrow">{t('map.gateCode')}</p>
          <div className="mt-1.5">
            <GateCode code={site.gateCode} size={isField ? 'field' : 'admin'} />
          </div>
          {isField && !site.gateCode ? (
            <p className="mt-1.5 text-f-small text-ink-faint">{t('map.ownStopsOnly')}</p>
          ) : null}
        </div>

        {site.contactName || phone ? (
          <div className="mt-5">
            <p className="eyebrow">{t('map.siteContact')}</p>
            {site.contactName ? (
              <p className={isField ? 'mt-1 text-f-body' : 'mt-1 text-body'}>{site.contactName}</p>
            ) : null}
            {phone && tel ? (
              <a
                href={tel}
                className={
                  isField
                    ? 'mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-md border border-line-strong bg-base px-4 text-f-body font-semibold'
                    : 'data mt-1 inline-flex items-center gap-1.5 text-body font-medium text-enroute hover:underline'
                }
              >
                <Phone className={isField ? 'size-5' : 'size-3.5'} aria-hidden />
                <span className="data">{phone}</span>
              </a>
            ) : null}
          </div>
        ) : null}
      </div>

      {mode === 'admin' && (onEdit || onArchive) ? (
        <footer className="flex gap-2 border-t border-line px-4 py-3">
          {onEdit ? (
            <Button variant="outline" onClick={onEdit} className="flex-1">
              <Pencil className="size-3.5" aria-hidden />
              {t('map.editSite')}
            </Button>
          ) : null}
          {onArchive ? (
            <Button variant="danger" onClick={onArchive}>
              <Archive className="size-3.5" aria-hidden />
              {t('map.archive')}
            </Button>
          ) : null}
        </footer>
      ) : null}

      {mode === 'admin' ? (
        <p className="border-t border-line px-4 py-2 text-micro text-ink-faint">
          {t('asset.tankCount', { count: site.assets.length })} ·{' '}
          {t('asset.largest', { type: t(`asset.${site.primaryAssetType}`) })}
        </p>
      ) : null}
    </aside>
  );
}
