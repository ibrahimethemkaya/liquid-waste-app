'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, Textarea, FieldRow } from '@/components/ui/field';
import type { AssetType } from '@/db/schema';
import { useLocale, useT } from '@/lib/i18n/provider';
import { formatDuration } from '@/lib/time';
import { formatNumber } from '@/lib/utils';

type SiteAsset = {
  siteId: string;
  siteName: string;
  address: string;
  customerId: string;
  customerName: string;
  assetId: string;
  assetType: AssetType;
  assetLabel: string | null;
  capacityGallons: number;
};

/**
 * Adding work to the day. Narrows customer → site → tank → service, because
 * that is the order the dispatcher already has in their head when the phone
 * call comes in.
 */
export function AddJobForm({
  catalogue,
  serviceTypes,
  drivers,
  serviceDate,
}: {
  catalogue: SiteAsset[];
  serviceTypes: { id: string; name: string; defaultDurationMin: number }[];
  drivers: { id: string; fullName: string }[];
  serviceDate: string;
}) {
  const router = useRouter();
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [assetId, setAssetId] = useState('');
  const [serviceTypeId, setServiceTypeId] = useState(serviceTypes[0]?.id ?? '');
  const [assignedUserId, setAssignedUserId] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const customers = useMemo(() => {
    const seen = new Map<string, string>();
    for (const row of catalogue) seen.set(row.customerId, row.customerName);
    return [...seen.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [catalogue]);

  const sites = useMemo(() => {
    const seen = new Map<string, { id: string; name: string; address: string }>();
    for (const row of catalogue) {
      if (row.customerId !== customerId) continue;
      seen.set(row.siteId, { id: row.siteId, name: row.siteName, address: row.address });
    }
    return [...seen.values()];
  }, [catalogue, customerId]);

  const assets = useMemo(
    () => catalogue.filter((row) => row.siteId === siteId),
    [catalogue, siteId],
  );

  function reset() {
    setCustomerId('');
    setSiteId('');
    setAssetId('');
    setAdminNotes('');
    setError(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch('/api/stops', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          serviceDate,
          assignedUserId: assignedUserId || null,
          assetId,
          serviceTypeId,
          adminNotes: adminNotes.trim(),
        }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        setError(body.error ?? 'addJob.failed');
        return;
      }
      reset();
      setOpen(false);
      router.refresh();
    } catch {
      setError('addJob.unreachable');
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Plus className="size-3.5" aria-hidden />
        {t('addJob.open')}
      </Button>
    );
  }

  return (
    <form
      onSubmit={submit}
      /* A sheet that owns the screen on a phone; a floating panel beside the
         board on a desktop. */
      className="fixed inset-0 z-40 flex flex-col overflow-y-auto border-line-strong bg-raised p-4
                 md:absolute md:inset-auto md:right-4 md:top-14 md:z-20 md:block md:w-[24rem] md:rounded-lg md:border md:shadow-panel"
    >
      <div className="mb-3 flex items-start justify-between">
        <div>
          <p className="eyebrow">{t('addJob.open')}</p>
          <h2 className="mt-0.5 text-lead font-bold tracking-tight">{t('addJob.title')}</h2>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            reset();
          }}
          aria-label={t('common.close')}
          className="grid size-8 place-items-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <FieldRow label={t('addJob.customer')}>
        <Select
          value={customerId}
          onChange={(event) => {
            setCustomerId(event.target.value);
            setSiteId('');
            setAssetId('');
          }}
          required
        >
          <option value="">{t('addJob.chooseCustomer')}</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name}
            </option>
          ))}
        </Select>
      </FieldRow>

      <FieldRow label={t('addJob.site')}>
        <Select
          value={siteId}
          onChange={(event) => {
            setSiteId(event.target.value);
            setAssetId('');
          }}
          disabled={!customerId}
          required
        >
          <option value="">{customerId ? t('addJob.chooseSite') : t('addJob.pickCustomerFirst')}</option>
          {sites.map((site) => (
            <option key={site.id} value={site.id}>
              {site.name}
            </option>
          ))}
        </Select>
      </FieldRow>

      <FieldRow label={t('addJob.tank')}>
        <Select
          value={assetId}
          onChange={(event) => setAssetId(event.target.value)}
          disabled={!siteId}
          required
        >
          <option value="">{siteId ? t('addJob.chooseTank') : t('addJob.pickSiteFirst')}</option>
          {assets.map((asset) => (
            <option key={asset.assetId} value={asset.assetId}>
              {t(`asset.${asset.assetType}`)}
              {asset.assetLabel ? ` — ${asset.assetLabel}` : ''} ·{' '}
              {t('common.gallonsShort', { value: formatNumber(asset.capacityGallons, locale) })}
            </option>
          ))}
        </Select>
      </FieldRow>

      <FieldRow label={t('addJob.service')}>
        <Select value={serviceTypeId} onChange={(event) => setServiceTypeId(event.target.value)} required>
          {serviceTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name} · {formatDuration(type.defaultDurationMin, t)}
            </option>
          ))}
        </Select>
      </FieldRow>

      <FieldRow label={t('addJob.driver')} hint={t('addJob.driverHint')}>
        <Select value={assignedUserId} onChange={(event) => setAssignedUserId(event.target.value)}>
          <option value="">{t('day.unassigned')}</option>
          {drivers.map((driver) => (
            <option key={driver.id} value={driver.id}>
              {driver.fullName}
            </option>
          ))}
        </Select>
      </FieldRow>

      <FieldRow label={t('addJob.note')}>
        <Textarea
          value={adminNotes}
          onChange={(event) => setAdminNotes(event.target.value)}
          rows={2}
          placeholder={t('addJob.notePlaceholder')}
        />
      </FieldRow>

      {error ? (
        <p role="alert" className="mb-3 rounded-md border border-skipped/30 bg-skipped-soft px-3 py-2 text-small text-skipped">
          {t(error)}
        </p>
      ) : null}

      <Button type="submit" variant="primary" full disabled={saving || !assetId}>
        {saving ? t('addJob.submitting') : t('addJob.submit')}
      </Button>
    </form>
  );
}
