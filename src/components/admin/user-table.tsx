'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { Input, Select, FieldRow } from '@/components/ui/field';
import type { UserRole } from '@/db/schema';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

type Row = {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  active: boolean;
  createdAt: Date;
};

/** A generated password beats one a dispatcher invents on the phone, and it is
 *  shown once, on screen, to be read out — never emailed, never stored. */
function suggestPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export function UserTable({ users, currentUserId }: { users: Row[]; currentUserId: string }) {
  const router = useRouter();
  const t = useT();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deactivating, setDeactivating] = useState<Row | null>(null);
  const [resetting, setResetting] = useState<Row | null>(null);
  const [issuedPassword, setIssuedPassword] = useState<{ email: string; password: string } | null>(null);

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('field_user');
  const [password, setPassword] = useState(suggestPassword);

  async function createUser(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, fullName, role, temporaryPassword: password }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        setError(body.error ?? 'people.createFailed');
        return;
      }
      setIssuedPassword({ email, password });
      setCreating(false);
      setEmail('');
      setFullName('');
      setPassword(suggestPassword());
      router.refresh();
    } catch {
      setError('people.unreachable');
    } finally {
      setBusy(false);
    }
  }

  async function patch(userId: string, body: unknown, failure: string) {
    setError(null);
    const response = await fetch(`/api/users/${userId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const payload = (await response.json()) as { error?: string };
      setError(payload.error ?? failure);
      return false;
    }
    router.refresh();
    return true;
  }

  return (
    <div className="mx-auto w-full max-w-[64rem] p-4 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-title font-extrabold tracking-tight md:text-display">{t('people.title')}</h1>
          <p className="mt-1 text-body text-ink-muted">{t('people.subtitle')}</p>
        </div>
        {!creating ? (
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus className="size-3.5" aria-hidden />
            {t('people.addPerson')}
          </Button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-md border border-skipped/30 bg-skipped-soft px-3 py-2 text-small text-skipped">
          {t(error)}
        </p>
      ) : null}

      {issuedPassword ? (
        <div className="mt-4 rounded-md border border-hivis/40 bg-hivis-soft px-4 py-3">
          <p className="eyebrow">{t('people.readOnce')}</p>
          <p className="mt-1 text-body">
            {t('people.canSignInWith', { email: issuedPassword.email })}{' '}
            <code className="data rounded-sm border border-hivis/40 bg-raised px-1.5 py-0.5 font-semibold">
              {issuedPassword.password}
            </code>
          </p>
          <p className="mt-1.5 text-tiny text-ink-muted">{t('people.onlyTimeShown')}</p>
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setIssuedPassword(null)}>
            {t('common.gotIt')}
          </Button>
        </div>
      ) : null}

      {creating ? (
        <form
          onSubmit={createUser}
          className="mt-4 rounded-lg border border-line-strong bg-raised p-4"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <FieldRow label={t('people.fullName')}>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </FieldRow>
            <FieldRow label={t('people.email')}>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoCapitalize="off"
                required
              />
            </FieldRow>
            <FieldRow label={t('people.role')}>
              <Select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                <option value="field_user">{t('people.roleDriverOption')}</option>
                <option value="admin">{t('people.roleAdminOption')}</option>
              </Select>
            </FieldRow>
            <FieldRow label={t('people.tempPassword')} hint={t('people.tempPasswordHint')}>
              <div className="flex gap-2">
                <Input value={password} onChange={(e) => setPassword(e.target.value)} className="data" required />
                <Button type="button" variant="outline" onClick={() => setPassword(suggestPassword())}>
                  {t('people.newPassword')}
                </Button>
              </div>
            </FieldRow>
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCreating(false)} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? t('people.creating') : t('people.create')}
            </Button>
          </div>
        </form>
      ) : null}

      {/*
        One table, two layouts. Below md every part becomes a block, so each
        person is a stacked card; from md up the display properties revert and
        it is a real table again.

        A card list rendered separately would mean the same five fields written
        twice and drifting apart on the sixth edit.
      */}
      <table className="mt-6 block w-full border-collapse text-left md:table">
        <thead className="hidden md:table-header-group">
          <tr className="border-b border-line-strong">
            <th className="eyebrow pb-2">{t('people.name')}</th>
            <th className="eyebrow pb-2">{t('people.email')}</th>
            <th className="eyebrow pb-2">{t('people.role')}</th>
            <th className="eyebrow pb-2">{t('people.status')}</th>
            <th className="eyebrow pb-2 text-right">{t('people.actions')}</th>
          </tr>
        </thead>
        <tbody className="block md:table-row-group">
          {users.map((row) => {
            const isSelf = row.id === currentUserId;
            return (
              <tr
                key={row.id}
                className={cn(
                  'mb-3 block rounded-lg border border-line bg-raised p-3',
                  'md:mb-0 md:table-row md:rounded-none md:border-0 md:border-b md:bg-transparent md:p-0',
                  !row.active && 'text-ink-faint',
                )}
              >
                <td className="block text-lead font-semibold md:table-cell md:py-2.5 md:text-body md:font-medium">
                  {row.fullName}
                  {isSelf ? (
                    <span className="ml-2 text-micro text-ink-faint">{t('people.you')}</span>
                  ) : null}
                </td>
                <td className="data block text-small md:table-cell md:py-2.5">{row.email}</td>
                <td className="block pt-3 md:table-cell md:py-2.5 md:pt-2.5">
                  <span className="eyebrow mb-1 block md:hidden">{t('people.role')}</span>
                  <Select
                    value={row.role}
                    aria-label={t('people.roleFor', { name: row.fullName })}
                    disabled={isSelf}
                    className="w-full text-small md:h-8 md:w-[11rem]"
                    onChange={(event) =>
                      patch(row.id, { action: 'role', role: event.target.value }, 'people.roleChangeFailed')
                    }
                  >
                    <option value="field_user">{t('people.roleDriver')}</option>
                    <option value="admin">{t('people.roleAdmin')}</option>
                  </Select>
                </td>
                <td className="block pt-3 md:table-cell md:py-2.5 md:pt-2.5">
                  <span
                    className={cn(
                      'inline-block rounded-full border px-2 py-0.5 text-micro font-semibold uppercase tracking-wider',
                      row.active
                        ? 'border-completed/30 bg-completed-soft text-completed'
                        : 'border-line-strong bg-sunken text-ink-muted',
                    )}
                  >
                    {row.active ? t('people.active') : t('people.off')}
                  </span>
                </td>
                <td className="block pt-3 md:table-cell md:py-2.5 md:pt-2.5">
                  <div className="flex flex-wrap gap-2 md:justify-end md:gap-1.5">
                    <Button variant="ghost" size="sm" onClick={() => setResetting(row)}>
                      <KeyRound className="size-3.5" aria-hidden />
                      {t('people.resetPassword')}
                    </Button>
                    {row.active ? (
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={isSelf}
                        onClick={() => setDeactivating(row)}
                      >
                        {t('people.turnOff')}
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          patch(row.id, { action: 'active', active: true }, 'people.reactivateFailed')
                        }
                      >
                        {t('people.turnOn')}
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <Confirm
        open={Boolean(deactivating)}
        title={t('people.confirmOffTitle')}
        destructive
        body={
          deactivating ? t('people.confirmOffBody', { name: deactivating.fullName }) : null
        }
        confirmLabel={t('people.confirmOffAction')}
        busy={busy}
        onConfirm={async () => {
          if (!deactivating) return;
          setBusy(true);
          await patch(deactivating.id, { action: 'active', active: false }, 'people.turnOffFailed');
          setBusy(false);
          setDeactivating(null);
        }}
        onCancel={() => setDeactivating(null)}
      />

      <Confirm
        open={Boolean(resetting)}
        title={t('people.confirmResetTitle')}
        body={
          resetting ? t('people.confirmResetBody', { email: resetting.email }) : null
        }
        confirmLabel={t('people.confirmResetAction')}
        busy={busy}
        onConfirm={async () => {
          if (!resetting) return;
          const generated = suggestPassword();
          setBusy(true);
          const okay = await patch(
            resetting.id,
            { action: 'password', temporaryPassword: generated },
            'people.resetFailed',
          );
          if (okay) setIssuedPassword({ email: resetting.email, password: generated });
          setBusy(false);
          setResetting(null);
        }}
        onCancel={() => setResetting(null)}
      />
    </div>
  );
}
