'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useT } from '@/lib/i18n/provider';
import { shiftServiceDate } from '@/lib/time';
import { cn } from '@/lib/utils';

/**
 * Date navigation. The date lives in the URL so a dispatcher can bookmark
 * tomorrow, and so a refresh does not throw them back to today mid-plan.
 */
export function DayPicker({
  serviceDate,
  today,
  formatted,
  regions,
  regionId,
}: {
  serviceDate: string;
  today: string;
  formatted: string;
  regions: { id: string; name: string; stateCode: string }[];
  regionId: string;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const t = useT();

  function hrefFor(date: string) {
    const next = new URLSearchParams(params.toString());
    next.set('date', date);
    return `${pathname}?${next.toString()}`;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 md:gap-3">
      <div className="flex items-center gap-1">
        <Link
          href={hrefFor(shiftServiceDate(serviceDate, -1))}
          aria-label={t('day.previousDay')}
          className="grid size-8 place-items-center rounded-md border border-line-strong bg-raised text-ink-muted hover:border-hivis hover:text-ink"
        >
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
        <Link
          href={hrefFor(shiftServiceDate(serviceDate, 1))}
          aria-label={t('day.nextDay')}
          className="grid size-8 place-items-center rounded-md border border-line-strong bg-raised text-ink-muted hover:border-hivis hover:text-ink"
        >
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>

      <div>
        <h1 className="text-lead font-bold leading-none tracking-tight md:text-title">{formatted}</h1>
        <p className="mt-1 flex items-center gap-2">
          {serviceDate === today ? (
            <span className="rounded-sm bg-hivis px-1.5 py-0.5 text-micro font-bold uppercase tracking-wider text-on-hivis">
              {t('day.today')}
            </span>
          ) : (
            <Link
              href={hrefFor(today)}
              className="text-tiny font-semibold text-enroute underline-offset-4 hover:underline"
            >
              {t('day.backToToday')}
            </Link>
          )}
          <span className="data hidden text-tiny text-ink-faint md:inline">{serviceDate}</span>
        </p>
      </div>

      <input
        type="date"
        value={serviceDate}
        aria-label={t('day.pickDate')}
        onChange={(event) => {
          if (event.target.value) router.push(hrefFor(event.target.value));
        }}
        className="data hidden h-8 rounded-md border border-line-strong bg-raised px-2 text-tiny text-ink focus:border-hivis focus:outline-none sm:block"
      />

      {/* One region exists today. The selector is built anyway: the day this
          company crosses a state line, the timezone and ticket prefix on this
          screen have to change with it, and that has to be a choice a
          dispatcher makes, not a deploy. */}
      <label className="ml-2 hidden items-center gap-2 lg:flex">
        <span className="eyebrow">{t('day.region')}</span>
        <select
          value={regionId}
          disabled={regions.length <= 1}
          onChange={(event) => {
            const next = new URLSearchParams(params.toString());
            next.set('region', event.target.value);
            router.push(`${pathname}?${next.toString()}`);
          }}
          className={cn(
            'h-8 rounded-md border border-line-strong bg-raised px-2 text-small text-ink focus:border-hivis focus:outline-none',
            regions.length <= 1 && 'text-ink-muted',
          )}
        >
          {regions.map((region) => (
            <option key={region.id} value={region.id}>
              {region.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
