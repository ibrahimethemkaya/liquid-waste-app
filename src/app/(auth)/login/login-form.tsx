'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { signIn, type LoginState } from './actions';

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="act" full disabled={pending}>
      {pending ? 'Signing in…' : 'Sign in'}
    </Button>
  );
}

export function LoginForm({ next, reason }: { next?: string; reason?: string }) {
  const [state, action] = useActionState<LoginState, FormData>(signIn, { error: null });

  const message =
    state.error ??
    (reason === 'deactivated' ? 'This account was turned off. Ask dispatch to reactivate it.' : null);

  return (
    <form action={action} className="mt-8">
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <div className="mb-5">
        <label htmlFor="email" className="eyebrow mb-1.5 block">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          required
          className="h-14 w-full rounded-md border border-line-strong bg-raised px-4
                     text-f-body text-ink placeholder:text-ink-faint focus:border-hivis focus:outline-none"
          placeholder="you@company.com"
        />
      </div>

      <div className="mb-6">
        <label htmlFor="password" className="eyebrow mb-1.5 block">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-14 w-full rounded-md border border-line-strong bg-raised px-4
                     text-f-body text-ink focus:border-hivis focus:outline-none"
        />
      </div>

      {message ? (
        <p
          role="alert"
          className="mb-5 rounded-md border border-skipped/35 bg-skipped-soft px-4 py-3 text-f-small text-skipped"
        >
          {message}
        </p>
      ) : null}

      <Submit />
    </form>
  );
}
