'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2, X, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, NumberInput, Select, Textarea, FieldRow } from '@/components/ui/field';
import { ASSET_TYPE_META, type AssetType } from '@/db/schema';

type Customer = { id: string; name: string; accountNo: string };

type AssetDraft = {
  key: string;
  assetType: AssetType;
  label: string;
  capacityGallons: string;
  notes: string;
};

const ASSET_TYPES = Object.keys(ASSET_TYPE_META) as AssetType[];

function newAsset(): AssetDraft {
  return {
    key: crypto.randomUUID(),
    assetType: 'grease_trap',
    label: '',
    capacityGallons: '',
    notes: '',
  };
}

/**
 * The form that opens when the dispatcher drops a pin. Address arrives
 * pre-filled from reverse geocoding, because the click already said where —
 * retyping the street is work the map has done.
 */
export function NewSitePanel({
  coords,
  customers,
  onCancel,
  onCreated,
}: {
  coords: { lat: number; lng: number };
  customers: Customer[];
  onCancel: () => void;
  onCreated: () => void;
}) {
  const [customerMode, setCustomerMode] = useState<'existing' | 'new'>(
    customers.length > 0 ? 'existing' : 'new',
  );
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? '');
  const [customerName, setCustomerName] = useState('');
  const [accountNo, setAccountNo] = useState('');

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [addressBusy, setAddressBusy] = useState(true);
  const [accessNotes, setAccessNotes] = useState('');
  const [gateCode, setGateCode] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  const [assets, setAssets] = useState<AssetDraft[]>([newAsset()]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAddressBusy(true);
    fetch(`/api/geocode?lat=${coords.lat}&lng=${coords.lng}`)
      .then((response) => response.json() as Promise<{ results?: { label: string }[] }>)
      .then((data) => {
        if (cancelled) return;
        const first = data.results?.[0];
        if (first) setAddress(first.label);
      })
      .catch(() => {
        // A failed lookup is not a blocker — the dispatcher types the address.
      })
      .finally(() => {
        if (!cancelled) setAddressBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [coords.lat, coords.lng]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const parsedAssets = assets.map((asset) => ({
      assetType: asset.assetType,
      label: asset.label.trim() || null,
      capacityGallons: Number(asset.capacityGallons),
      notes: asset.notes.trim() || null,
    }));

    if (parsedAssets.some((a) => !Number.isInteger(a.capacityGallons) || a.capacityGallons < 1)) {
      setError('Every tank needs a capacity in gallons.');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch('/api/sites', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          customer:
            customerMode === 'existing'
              ? { id: customerId }
              : { name: customerName.trim(), accountNo: accountNo.trim() },
          site: {
            name: name.trim(),
            address: address.trim(),
            lat: coords.lat,
            lng: coords.lng,
            accessNotes: accessNotes.trim(),
            gateCode: gateCode.trim(),
            contactName: contactName.trim(),
            contactPhone: contactPhone.trim(),
          },
          assets: parsedAssets,
        }),
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        setError(body.error ?? 'Could not save this location.');
        return;
      }
      onCreated();
    } catch {
      setError('Could not reach the server. Check the connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="absolute right-3 top-3 bottom-3 flex w-[24rem] flex-col overflow-hidden rounded-lg border border-line-strong bg-raised shadow-panel"
    >
      <header className="flex items-start gap-3 border-b border-line px-4 py-3">
        <div className="flex-1">
          <p className="eyebrow">New location</p>
          <h2 className="mt-0.5 text-lead font-bold tracking-tight">Add a site here</h2>
          <p className="data mt-1 flex items-center gap-1.5 text-tiny text-ink-muted">
            <MapPin className="size-3" aria-hidden />
            {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Discard this location"
          className="grid size-8 place-items-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <p className="eyebrow mb-2">Customer</p>
        <div className="mb-3 flex gap-1 rounded-md border border-line bg-base p-1">
          {(['existing', 'new'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setCustomerMode(mode)}
              className={`h-7 flex-1 rounded-sm text-tiny font-semibold ${
                customerMode === mode ? 'bg-steel text-raised' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {mode === 'existing' ? 'Existing' : 'New customer'}
            </button>
          ))}
        </div>

        {customerMode === 'existing' ? (
          <FieldRow label="Account">
            <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name} — {customer.accountNo}
                </option>
              ))}
            </Select>
          </FieldRow>
        ) : (
          <>
            <FieldRow label="Customer name">
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="City of Bowie — Public Works"
                required
              />
            </FieldRow>
            <FieldRow label="Account number">
              <Input
                value={accountNo}
                onChange={(e) => setAccountNo(e.target.value)}
                placeholder="BOWIE-PW"
                className="data"
                required
              />
            </FieldRow>
          </>
        )}

        <hr className="my-4 border-line" />

        <FieldRow label="Site name">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Main Campus — Kitchen"
            required
          />
        </FieldRow>

        <FieldRow label="Address" hint={addressBusy ? 'Looking up this spot…' : undefined}>
          <Input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="1200 Wilkens Ave, Baltimore, MD 21223"
            required
          />
        </FieldRow>

        <FieldRow label="Getting in" hint="What the driver needs to know at the gate.">
          <Textarea
            value={accessNotes}
            onChange={(e) => setAccessNotes(e.target.value)}
            placeholder="Loading dock on the south side. Dock plate is padlocked — front desk has the key."
          />
        </FieldRow>

        <div className="grid grid-cols-2 gap-3">
          <FieldRow label="Gate code">
            <Input
              value={gateCode}
              onChange={(e) => setGateCode(e.target.value)}
              className="data"
              autoComplete="off"
            />
          </FieldRow>
          <FieldRow label="Contact phone">
            <Input
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="data"
              placeholder="(410) 555-0142"
              inputMode="tel"
            />
          </FieldRow>
        </div>

        <FieldRow label="Contact name">
          <Input value={contactName} onChange={(e) => setContactName(e.target.value)} />
        </FieldRow>

        <hr className="my-4 border-line" />

        <div className="mb-2 flex items-center justify-between">
          <p className="eyebrow">Tanks at this site</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => setAssets((a) => [...a, newAsset()])}>
            <Plus className="size-3.5" aria-hidden />
            Add tank
          </Button>
        </div>

        <ul className="space-y-3">
          {assets.map((asset, index) => (
            <li key={asset.key} className="rounded-md border border-line bg-base p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="data text-tiny font-semibold text-ink-muted">
                  Tank {index + 1}
                </span>
                {assets.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setAssets((list) => list.filter((a) => a.key !== asset.key))}
                    aria-label={`Remove tank ${index + 1}`}
                    className="grid size-6 place-items-center rounded-sm text-ink-faint hover:bg-skipped-soft hover:text-skipped"
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </button>
                ) : null}
              </div>

              <div className="grid grid-cols-[1fr_7rem] gap-2">
                <Select
                  value={asset.assetType}
                  aria-label="Tank type"
                  onChange={(e) =>
                    setAssets((list) =>
                      list.map((a) =>
                        a.key === asset.key ? { ...a, assetType: e.target.value as AssetType } : a,
                      ),
                    )
                  }
                >
                  {ASSET_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {ASSET_TYPE_META[type].label}
                    </option>
                  ))}
                </Select>
                <NumberInput
                  value={asset.capacityGallons}
                  aria-label="Capacity in gallons"
                  placeholder="gal"
                  onChange={(e) =>
                    setAssets((list) =>
                      list.map((a) =>
                        a.key === asset.key ? { ...a, capacityGallons: e.target.value } : a,
                      ),
                    )
                  }
                  required
                />
              </div>

              <Input
                value={asset.label}
                placeholder="Label, e.g. Kitchen GT-1"
                className="mt-2"
                onChange={(e) =>
                  setAssets((list) =>
                    list.map((a) => (a.key === asset.key ? { ...a, label: e.target.value } : a)),
                  )
                }
              />
            </li>
          ))}
        </ul>
      </div>

      {error ? (
        <p role="alert" className="border-t border-skipped/30 bg-skipped-soft px-4 py-2.5 text-small text-skipped">
          {error}
        </p>
      ) : null}

      <footer className="flex gap-2 border-t border-line px-4 py-3">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" className="flex-1" disabled={saving}>
          {saving ? 'Saving…' : 'Save location'}
        </Button>
      </footer>
    </form>
  );
}
