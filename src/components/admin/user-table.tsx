'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { Input, Select, FieldRow } from '@/components/ui/field';
import type { UserRole } from '@/db/schema';
import { cn } from '@/lib/utils';

type Row = {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  active: boolean;
  createdAt: Date;
};

const ROLE_LABEL: Record<UserRole, string> = { admin: 'Dispatcher', field_user: 'Driver' };

/** A generated password beats one a dispatcher invents on the phone, and it is
 *  shown once, on screen, to be read out — never emailed, never stored. */
function suggestPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export function UserTable({ users, currentUserId }: { users: Row[]; currentUserId: string }) {
  const router = useRouter();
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
        setError(body.error ?? 'Could not create that account.');
        return;
      }
      setIssuedPassword({ email, password });
      setCreating(false);
      setEmail('');
      setFullName('');
      setPassword(suggestPassword());
      router.refresh();
    } catch {
      setError('Could not reach the server. Try again.');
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
    <div className="mx-auto w-full max-w-[64rem] p-6">
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="text-display font-extrabold tracking-tight">People</h1>
          <p className="mt-1 text-body text-ink-muted">
            Dispatchers plan the day. Drivers run it. Accounts are created here — there is no signup.
          </p>
        </div>
        {!creating ? (
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus className="size-3.5" aria-hidden />
            Add person
          </Button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-md border border-skipped/30 bg-skipped-soft px-3 py-2 text-small text-skipped">
          {error}
        </p>
      ) : null}

      {issuedPassword ? (
        <div className="mt-4 rounded-md border border-hivis/40 bg-hivis-soft px-4 py-3">
          <p className="eyebrow">Read this out once</p>
          <p className="mt-1 text-body">
            <strong className="font-semibold">{issuedPassword.email}</strong> can sign in with{' '}
            <code className="data rounded-sm border border-hivis/40 bg-raised px-1.5 py-0.5 font-semibold">
              {issuedPassword.password}
            </code>
          </p>
          <p className="mt-1.5 text-tiny text-ink-muted">
            This is the only time it is shown. Reset it from the row if it gets lost.
          </p>
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setIssuedPassword(null)}>
            Got it
          </Button>
        </div>
      ) : null}

      {creating ? (
        <form
          onSubmit={createUser}
          className="mt-4 rounded-lg border border-line-strong bg-raised p-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <FieldRow label="Full name">
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </FieldRow>
            <FieldRow label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoCapitalize="off"
                required
              />
            </FieldRow>
            <FieldRow label="Role">
              <Select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                <option value="field_user">Driver — field screens only</option>
                <option value="admin">Dispatcher — full access</option>
              </Select>
            </FieldRow>
            <FieldRow label="Temporary password" hint="Twelve characters or more.">
              <div className="flex gap-2">
                <Input value={password} onChange={(e) => setPassword(e.target.value)} className="data" required />
                <Button type="button" variant="outline" onClick={() => setPassword(suggestPassword())}>
                  New
                </Button>
              </div>
            </FieldRow>
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCreating(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Creating…' : 'Create account'}
            </Button>
          </div>
        </form>
      ) : null}

      <table className="mt-6 w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-line-strong">
            <th className="eyebrow pb-2">Name</th>
            <th className="eyebrow pb-2">Email</th>
            <th className="eyebrow pb-2">Role</th>
            <th className="eyebrow pb-2">Status</th>
            <th className="eyebrow pb-2 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((row) => {
            const isSelf = row.id === currentUserId;
            return (
              <tr key={row.id} className={cn('border-b border-line', !row.active && 'text-ink-faint')}>
                <td className="py-2.5 text-body font-medium">
                  {row.fullName}
                  {isSelf ? <span className="ml-2 text-micro text-ink-faint">you</span> : null}
                </td>
                <td className="data py-2.5 text-small">{row.email}</td>
                <td className="py-2.5">
                  <Select
                    value={row.role}
                    aria-label={`Role for ${row.fullName}`}
                    disabled={isSelf}
                    className="h-8 w-[11rem] text-small"
                    onChange={(event) =>
                      patch(row.id, { action: 'role', role: event.target.value }, 'Could not change that role.')
                    }
                  >
                    <option value="field_user">{ROLE_LABEL.field_user}</option>
                    <option value="admin">{ROLE_LABEL.admin}</option>
                  </Select>
                </td>
                <td className="py-2.5">
                  <span
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-micro font-semibold uppercase tracking-wider',
                      row.active
                        ? 'border-completed/30 bg-completed-soft text-completed'
                        : 'border-line-strong bg-sunken text-ink-muted',
                    )}
                  >
                    {row.active ? 'Active' : 'Off'}
                  </span>
                </td>
                <td className="py-2.5">
                  <div className="flex justify-end gap-1.5">
                    <Button variant="ghost" size="sm" onClick={() => setResetting(row)}>
                      <KeyRound className="size-3.5" aria-hidden />
                      Reset password
                    </Button>
                    {row.active ? (
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={isSelf}
                        onClick={() => setDeactivating(row)}
                      >
                        Turn off
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => patch(row.id, { action: 'active', active: true }, 'Could not reactivate.')}
                      >
                        Turn on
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
        title="Turn off this account?"
        destructive
        body={
          deactivating ? (
            <>
              <strong className="font-semibold text-ink">{deactivating.fullName}</strong> is signed out
              immediately and cannot sign back in. Their completed work stays on the record. You can turn
              the account back on at any time.
            </>
          ) : null
        }
        confirmLabel="Turn it off"
        busy={busy}
        onConfirm={async () => {
          if (!deactivating) return;
          setBusy(true);
          await patch(deactivating.id, { action: 'active', active: false }, 'Could not turn that account off.');
          setBusy(false);
          setDeactivating(null);
        }}
        onCancel={() => setDeactivating(null)}
      />

      <Confirm
        open={Boolean(resetting)}
        title="Issue a new password?"
        body={
          resetting ? (
            <>
              A new temporary password will be set for{' '}
              <strong className="font-semibold text-ink">{resetting.email}</strong> and shown once so you
              can read it out. Their current password stops working.
            </>
          ) : null
        }
        confirmLabel="Issue password"
        busy={busy}
        onConfirm={async () => {
          if (!resetting) return;
          const generated = suggestPassword();
          setBusy(true);
          const okay = await patch(
            resetting.id,
            { action: 'password', temporaryPassword: generated },
            'Could not reset that password.',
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
