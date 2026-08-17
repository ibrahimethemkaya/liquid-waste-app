'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import type { MapSite } from '@/db/queries/sites';
import { Button } from '@/components/ui/button';
import { Input, Textarea, FieldRow } from '@/components/ui/field';

/** Editing what a site is, not where it is — position is changed by dragging
 *  the pin, which is the gesture that matches the meaning. */
export function EditSitePanel({
  site,
  onCancel,
  onSaved,
}: {
  site: MapSite;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(site.name);
  const [address, setAddress] = useState(site.address);
  const [accessNotes, setAccessNotes] = useState(site.accessNotes ?? '');
  const [gateCode, setGateCode] = useState(site.gateCode ?? '');
  const [contactName, setContactName] = useState(site.contactName ?? '');
  const [contactPhone, setContactPhone] = useState(site.contactPhone ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/sites/${site.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          name: name.trim(),
          address: address.trim(),
          accessNotes: accessNotes.trim(),
          gateCode: gateCode.trim(),
          contactName: contactName.trim(),
          contactPhone: contactPhone.trim(),
        }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        setError(body.error ?? 'Could not save those changes.');
        return;
      }
      onSaved();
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
        <div className="min-w-0 flex-1">
          <p className="eyebrow truncate">{site.customerName}</p>
          <h2 className="mt-0.5 text-lead font-bold tracking-tight">Edit site</h2>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close without saving"
          className="grid size-8 place-items-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <FieldRow label="Site name">
          <Input value={name} onChange={(e) => setName(e.target.value)} required />
        </FieldRow>
        <FieldRow label="Address">
          <Input value={address} onChange={(e) => setAddress(e.target.value)} required />
        </FieldRow>
        <FieldRow label="Getting in">
          <Textarea value={accessNotes} onChange={(e) => setAccessNotes(e.target.value)} rows={4} />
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
              inputMode="tel"
            />
          </FieldRow>
        </div>
        <FieldRow label="Contact name">
          <Input value={contactName} onChange={(e) => setContactName(e.target.value)} />
        </FieldRow>

        <p className="mt-4 rounded-md border border-line bg-base px-3 py-2 text-tiny text-ink-muted">
          To change where this site sits, drag its pin on the map.
        </p>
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
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      </footer>
    </form>
  );
}
