'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Phone, CheckCircle2, SkipForward, Satellite } from 'lucide-react';
import type { JobDetail } from '@/db/queries/jobs';
import { AssetBadge, StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { GateCode } from '@/components/ui/gate-code';
import { Confirm } from '@/components/ui/confirm';
import { NavigateButton } from './navigate-button';
import { GallonsInput } from './gallons-input';
import { useDraft } from './use-draft';
import { formatDuration, formatTime } from '@/lib/time';
import { formatPhone, telHref } from '@/lib/utils';

/**
 * One stop, from pulling up at the gate to closing it out.
 *
 * The order of the screen is the order of the work: how to get in, what the
 * tank is, arrive, then what came out of it. Access notes and the gate code sit
 * at the top because the driver reads them standing at a locked gate with the
 * engine running.
 */
export function JobClient({ job, timeZone }: { job: JobDetail; timeZone: string }) {
  const router = useRouter();

  const draft = useDraft(`job:${job.workOrderId}`, {
    gallons: job.report?.gallonsPumped ?? '',
    notes: job.report?.fieldNotes ?? '',
  });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [skipping, setSkipping] = useState(false);
  const [skipReason, setSkipReason] = useState('');

  const arrived = job.status === 'on_site' || Boolean(job.report?.arrivedAt);
  const closed = job.status === 'completed' || job.status === 'skipped';
  const phone = formatPhone(job.contactPhone);
  const tel = telHref(job.contactPhone);

  async function post(body: unknown, failure: string) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/jobs/${job.workOrderId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        setError(payload.error ?? failure);
        return false;
      }
      return true;
    } catch {
      setError('Could not reach dispatch. Your entry is saved on this iPad — try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function arrive() {
    // A refused location prompt must not stop the work. Wait briefly, then go
    // ahead without a fix and say so.
    const coords = await new Promise<{ lat: number; lng: number } | null>((resolve) => {
      if (!('geolocation' in navigator)) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 },
      );
    });

    if (!coords) {
      setGpsNotice('Arrived without a GPS fix. Dispatch will see the time but not the position.');
    }

    const okay = await post({ action: 'arrive', lat: coords?.lat ?? null, lng: coords?.lng ?? null }, 'Could not record your arrival.');
    if (okay) router.refresh();
  }

  async function complete() {
    const okay = await post(
      { action: 'report', gallonsPumped: draft.value.gallons, fieldNotes: draft.value.notes, complete: true },
      'Could not save the service report.',
    );
    if (okay) {
      draft.clear();
      router.push('/field/today');
    }
  }

  async function confirmSkip() {
    const okay = await post({ action: 'skip', reason: skipReason }, 'Could not skip that stop.');
    if (okay) {
      draft.clear();
      setSkipping(false);
      router.push('/field/today');
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="border-b border-line bg-raised px-4 py-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow">
              Stop {job.sequence} of {job.totalStops}
            </p>
            <h1 className="mt-0.5 truncate text-f-title font-extrabold leading-tight tracking-tight">
              {job.customerName}
            </h1>
            <p className="text-f-body text-ink-muted">{job.siteName}</p>
          </div>
          <StatusPill status={job.status} size="lg" />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {draft.restored && !closed ? (
          <p className="mb-4 rounded-md border border-enroute/35 bg-enroute-soft px-3 py-2.5 text-f-small text-enroute">
            Picked up where you left off — your last entry on this iPad was restored.
          </p>
        ) : null}

        {/* Getting in comes first. It is the only thing on this screen that is
            useless five minutes later. */}
        <section className="rounded-lg border-2 border-hivis bg-hivis-soft p-4">
          <p className="eyebrow text-hivis-deep">Getting in</p>
          {job.accessNotes ? (
            <p className="mt-1.5 text-f-lead font-medium leading-snug">{job.accessNotes}</p>
          ) : (
            <p className="mt-1.5 text-f-body text-ink-muted">No access notes for this site.</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <GateCode code={job.gateCode} />
            {phone && tel ? (
              <a
                href={tel}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-line-strong bg-raised px-4 text-f-body font-semibold"
              >
                <Phone className="size-5" aria-hidden />
                <span className="data">{phone}</span>
              </a>
            ) : null}
          </div>
          {job.contactName ? (
            <p className="mt-2 text-f-small text-ink-muted">Ask for {job.contactName}</p>
          ) : null}
        </section>

        <section className="mt-4 rounded-lg border border-line bg-raised p-4">
          <p className="eyebrow">The tank</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <AssetBadge type={job.assetType} size="lg" />
            <span className="data rounded-sm border border-line bg-base px-2 py-1 text-f-small font-semibold">
              {job.capacityGallons.toLocaleString('en-US')} gal
            </span>
            {job.assetLabel ? <span className="text-f-small text-ink-muted">{job.assetLabel}</span> : null}
          </div>
          {job.assetNotes ? (
            <p className="mt-2 text-f-body leading-snug text-ink-muted">{job.assetNotes}</p>
          ) : null}

          <p className="mt-3 text-f-body">{job.address}</p>
          <p className="mt-1 text-f-small text-ink-muted">
            {job.serviceTypeName} · {formatDuration(job.durationMin)}
            {job.vehicleLabel ? ` · ${job.vehicleLabel}` : ''}
          </p>

          {job.adminNotes ? (
            <div className="mt-3 border-t border-line pt-3">
              <p className="eyebrow">From dispatch</p>
              <p className="mt-1 text-f-body leading-snug">{job.adminNotes}</p>
            </div>
          ) : null}

          <div className="mt-4">
            <NavigateButton lat={job.lat} lng={job.lng} size="touch" label="Navigate to this site" />
          </div>
        </section>

        {gpsNotice ? (
          <p className="mt-4 flex items-start gap-2 rounded-md border border-line-strong bg-base px-3 py-2.5 text-f-small text-ink-muted">
            <Satellite className="mt-0.5 size-4 shrink-0" aria-hidden />
            {gpsNotice}
          </p>
        ) : null}

        {closed ? (
          <section className="mt-4 rounded-lg border-2 border-completed bg-completed-soft p-5 text-center">
            <CheckCircle2 className="mx-auto size-8 text-completed" aria-hidden />
            <h2 className="mt-2 text-f-lead font-extrabold tracking-tight text-completed">
              {job.status === 'completed' ? 'Stop closed out' : 'Stop skipped'}
            </h2>
            {job.report?.gallonsPumped ? (
              <p className="data mt-1 text-f-body">{job.report.gallonsPumped} gallons recorded</p>
            ) : null}
            {job.report?.arrivedAt ? (
              <p className="mt-1 text-f-small text-ink-muted">
                Arrived {formatTime(job.report.arrivedAt, timeZone)}
                {job.report.departedAt ? ` · left ${formatTime(job.report.departedAt, timeZone)}` : ''}
              </p>
            ) : null}
          </section>
        ) : !arrived ? (
          <section className="mt-4">
            <Button variant="primary" size="act" full onClick={arrive} disabled={busy}>
              {busy ? 'Recording…' : 'Arrive'}
            </Button>
            <p className="mt-2 text-center text-f-small text-ink-muted">
              Records the time and, if the iPad allows it, where you parked.
            </p>
          </section>
        ) : (
          <section className="mt-4">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-f-lead font-bold tracking-tight">What came out</h2>
              {job.report?.arrivedAt ? (
                <p className="data text-f-small text-ink-muted">
                  On site since {formatTime(job.report.arrivedAt, timeZone)}
                </p>
              ) : null}
            </div>

            <GallonsInput
              value={draft.value.gallons}
              capacityGallons={job.capacityGallons}
              onChange={(gallons) => draft.update({ gallons })}
            />

            <label className="mt-4 block">
              <span className="eyebrow mb-1.5 block">Notes for dispatch</span>
              <textarea
                value={draft.value.notes}
                onChange={(event) => draft.update({ notes: event.target.value })}
                rows={3}
                placeholder="Lid was cracked. Told the kitchen manager."
                className="w-full rounded-md border border-line-strong bg-raised px-3 py-2.5 text-f-body leading-relaxed focus:border-hivis focus:outline-none"
              />
            </label>
          </section>
        )}

        {error ? (
          <p role="alert" className="mt-4 rounded-md border border-skipped/35 bg-skipped-soft px-3 py-2.5 text-f-body text-skipped">
            {error}
          </p>
        ) : null}
      </div>

      {!closed ? (
        <footer className="shrink-0 border-t border-line-strong bg-raised p-3">
          {arrived ? (
            <div className="grid grid-cols-[auto_1fr] gap-3">
              <Button variant="outline" size="act" onClick={() => setSkipping(true)} disabled={busy}>
                <SkipForward className="size-5" aria-hidden />
                Can’t do it
              </Button>
              <Button
                variant="primary"
                size="act"
                onClick={complete}
                disabled={busy || draft.value.gallons === '' || Number(draft.value.gallons) <= 0}
              >
                {busy ? 'Saving…' : 'Close out this stop'}
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="touch" full onClick={() => setSkipping(true)} disabled={busy}>
              Can’t do this stop
            </Button>
          )}
        </footer>
      ) : null}

      <Confirm
        open={skipping}
        title="Skip this stop?"
        destructive
        body={
          <>
            <p>Dispatch sees this straight away, so say what stopped you.</p>
            <textarea
              value={skipReason}
              onChange={(event) => setSkipReason(event.target.value)}
              rows={3}
              placeholder="Gate locked, nobody on site, called the number twice."
              className="mt-3 w-full rounded-md border border-line-strong bg-base px-3 py-2 text-body focus:border-hivis focus:outline-none"
            />
          </>
        }
        confirmLabel="Skip the stop"
        busy={busy}
        onConfirm={confirmSkip}
        onCancel={() => setSkipping(false)}
      />
    </div>
  );
}
