'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, Textarea, FieldRow } from '@/components/ui/field';
import { ASSET_TYPE_META, type AssetType } from '@/db/schema';
import { formatDuration } from '@/lib/time';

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
        setError(body.error ?? 'Could not add that job.');
        return;
      }
      reset();
      setOpen(false);
      router.refresh();
    } catch {
      setError('Could not reach the server. Try again.');
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Plus className="size-3.5" aria-hidden />
        Add job
      </Button>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="absolute right-4 top-14 z-20 w-[24rem] rounded-lg border border-line-strong bg-raised p-4 shadow-panel"
    >
      <div className="mb-3 flex items-start justify-between">
        <div>
          <p className="eyebrow">Add job</p>
          <h2 className="mt-0.5 text-lead font-bold tracking-tight">New stop for this day</h2>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            reset();
          }}
          aria-label="Close"
          className="grid size-8 place-items-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <FieldRow label="Customer">
        <Select
          value={customerId}
          onChange={(event) => {
            setCustomerId(event.target.value);
            setSiteId('');
            setAssetId('');
          }}
          required
        >
          <option value="">Choose a customer</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name}
            </option>
          ))}
        </Select>
      </FieldRow>

      <FieldRow label="Site">
        <Select
          value={siteId}
          onChange={(event) => {
            setSiteId(event.target.value);
            setAssetId('');
          }}
          disabled={!customerId}
          required
        >
          <option value="">{customerId ? 'Choose a site' : 'Pick a customer first'}</option>
          {sites.map((site) => (
            <option key={site.id} value={site.id}>
              {site.name}
            </option>
          ))}
        </Select>
      </FieldRow>

      <FieldRow label="Tank">
        <Select
          value={assetId}
          onChange={(event) => setAssetId(event.target.value)}
          disabled={!siteId}
          required
        >
          <option value="">{siteId ? 'Choose a tank' : 'Pick a site first'}</option>
          {assets.map((asset) => (
            <option key={asset.assetId} value={asset.assetId}>
              {ASSET_TYPE_META[asset.assetType].label}
              {asset.assetLabel ? ` — ${asset.assetLabel}` : ''} ·{' '}
              {asset.capacityGallons.toLocaleString('en-US')} gal
            </option>
          ))}
        </Select>
      </FieldRow>

      <FieldRow label="Service">
        <Select value={serviceTypeId} onChange={(event) => setServiceTypeId(event.target.value)} required>
          {serviceTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name} · {formatDuration(type.defaultDurationMin)}
            </option>
          ))}
        </Select>
      </FieldRow>

      <FieldRow label="Driver" hint="Leave unassigned to park it on the board.">
        <Select value={assignedUserId} onChange={(event) => setAssignedUserId(event.target.value)}>
          <option value="">Unassigned</option>
          {drivers.map((driver) => (
            <option key={driver.id} value={driver.id}>
              {driver.fullName}
            </option>
          ))}
        </Select>
      </FieldRow>

      <FieldRow label="Note for the driver">
        <Textarea
          value={adminNotes}
          onChange={(event) => setAdminNotes(event.target.value)}
          rows={2}
          placeholder="Call ahead — the loading dock is blocked before 9."
        />
      </FieldRow>

      {error ? (
        <p role="alert" className="mb-3 rounded-md border border-skipped/30 bg-skipped-soft px-3 py-2 text-small text-skipped">
          {error}
        </p>
      ) : null}

      <Button type="submit" variant="primary" full disabled={saving || !assetId}>
        {saving ? 'Adding…' : 'Add to the day'}
      </Button>
    </form>
  );
}
