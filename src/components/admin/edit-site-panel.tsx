'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import type { MapSite } from '@/db/queries/sites';
import { Button } from '@/components/ui/button';
import { Input, Textarea, FieldRow } from '@/components/ui/field';
import { useT } from '@/lib/i18n/provider';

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
  const t = useT();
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
        setError(body.error ?? 'siteForm.changesFailed');
        return;
      }
      onSaved();
    } catch {
      setError('siteForm.unreachable');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="absolute inset-x-0 bottom-0 top-0 z-20 flex flex-col overflow-hidden border border-line-strong bg-raised shadow-panel
                 md:inset-auto md:bottom-3 md:right-3 md:top-3 md:w-[24rem] md:rounded-lg"
    >
      <header className="flex items-start gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="eyebrow truncate">{site.customerName}</p>
          <h2 className="mt-0.5 text-lead font-bold tracking-tight">{t('siteForm.editTitle')}</h2>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label={t('siteForm.closeWithoutSaving')}
          className="grid size-8 place-items-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <FieldRow label={t('siteForm.siteName')}>
          <Input value={name} onChange={(e) => setName(e.target.value)} required />
        </FieldRow>
        <FieldRow label={t('siteForm.address')}>
          <Input value={address} onChange={(e) => setAddress(e.target.value)} required />
        </FieldRow>
        <FieldRow label={t('siteForm.gettingIn')}>
          <Textarea value={accessNotes} onChange={(e) => setAccessNotes(e.target.value)} rows={4} />
        </FieldRow>
        <div className="grid grid-cols-2 gap-3">
          <FieldRow label={t('siteForm.gateCode')}>
            <Input
              value={gateCode}
              onChange={(e) => setGateCode(e.target.value)}
              className="data"
              autoComplete="off"
            />
          </FieldRow>
          <FieldRow label={t('siteForm.contactPhone')}>
            <Input
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="data"
              inputMode="tel"
            />
          </FieldRow>
        </div>
        <FieldRow label={t('siteForm.contactName')}>
          <Input value={contactName} onChange={(e) => setContactName(e.target.value)} />
        </FieldRow>

        <p className="mt-4 rounded-md border border-line bg-base px-3 py-2 text-tiny text-ink-muted">
          {t('siteForm.dragToMove')}
        </p>
      </div>

      {error ? (
        <p role="alert" className="border-t border-skipped/30 bg-skipped-soft px-4 py-2.5 text-small text-skipped">
          {t(error)}
        </p>
      ) : null}

      <footer className="flex gap-2 border-t border-line px-4 py-3">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="primary" className="flex-1" disabled={saving}>
          {saving ? t('common.saving') : t('siteForm.saveChanges')}
        </Button>
      </footer>
    </form>
  );
}
