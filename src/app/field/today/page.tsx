import { getDefaultRegion, requirePageRole } from '@/lib/auth';
import { getDriverDay } from '@/db/queries/routes';
import { getT } from '@/lib/i18n/server';
import { formatServiceDateLong, serviceDateIn } from '@/lib/time';
import { CurrentStopCard } from '@/components/field/current-stop-card';
import { StopRow } from '@/components/field/stop-row';

export const metadata = { title: 'My day — Waste Ops' };

export default async function TodayPage() {
  const user = await requirePageRole('any');
  const region = await getDefaultRegion(user.organizationId);
  const { t, locale } = await getT();
  const serviceDate = serviceDateIn(region.timezone);

  const day = await getDriverDay({
    organizationId: user.organizationId,
    appUserId: user.id,
    serviceDate,
  });

  const stops = day?.stops ?? [];
  const done = stops.filter((s) => s.status === 'completed' || s.status === 'skipped');
  const current =
    stops.find((s) => s.status === 'on_site' || s.status === 'en_route') ??
    stops.find((s) => s.status === 'scheduled');
  const rest = stops.filter((s) => s.id !== current?.id);
  const progress = stops.length === 0 ? 0 : Math.round((done.length / stops.length) * 100);
  const longDate = formatServiceDateLong(serviceDate, region.timezone, locale);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="border-b border-line bg-raised px-3 py-3 sm:px-4">
        <p className="eyebrow">{user.fullName}</p>
        <div className="mt-0.5 flex items-baseline justify-between gap-4">
          <h1 className="text-f-lead font-extrabold leading-tight tracking-tight sm:text-f-title">
            {longDate}
          </h1>
          {day?.route.vehicleLabel ? (
            <p className="data shrink-0 rounded-sm border border-line bg-base px-2.5 py-1 text-f-small font-semibold">
              {day.route.vehicleLabel}
            </p>
          ) : null}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-4">
        {stops.length === 0 ? (
          <div className="rounded-lg border border-dashed border-line-strong bg-raised px-6 py-16 text-center">
            <h2 className="text-f-title font-bold tracking-tight">{t('field.noStopsTitle')}</h2>
            <p className="mx-auto mt-2 max-w-[28rem] text-f-body text-ink-muted">
              {t('field.noStopsBody', { date: longDate })}
            </p>
          </div>
        ) : (
          <>
            {current ? (
              <CurrentStopCard stop={current} />
            ) : (
              <div className="rounded-lg border-2 border-completed bg-completed-soft px-6 py-10 text-center">
                <h2 className="text-f-title font-extrabold tracking-tight text-completed">
                  {t('field.routeCompleteTitle')}
                </h2>
                <p className="mt-2 text-f-body text-ink-muted">
                  {t('field.routeCompleteBody', { count: stops.length })}
                </p>
              </div>
            )}

            {rest.length > 0 ? (
              <>
                <h2 className="eyebrow mt-6 mb-2">
                  {current ? t('field.restOfDay') : t('field.todaysStops')} · {rest.length}
                </h2>
                <ul className="space-y-2">
                  {rest.map((stop) => (
                    <StopRow key={stop.id} stop={stop} />
                  ))}
                </ul>
              </>
            ) : null}
          </>
        )}
      </div>

      {stops.length > 0 ? (
        <footer className="shrink-0 border-t border-line-strong bg-raised px-3 py-3 sm:px-4">
          <div className="flex items-center justify-between">
            <p className="text-f-body font-semibold">
              {t('field.progress', { done: done.length, total: stops.length })}
            </p>
            <p className="data text-f-small text-ink-muted">{progress}%</p>
          </div>
          <div
            className="gauge mt-2"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="gauge-fill" style={{ width: `${progress}%` }} />
          </div>
        </footer>
      ) : null}
    </div>
  );
}
