'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { LanguageToggle } from '@/components/ui/language-toggle';
import { useT } from '@/lib/i18n/provider';
import { signIn, type LoginState } from './actions';

function Submit() {
  const { pending } = useFormStatus();
  const t = useT();
  return (
    <Button type="submit" variant="primary" size="act" full disabled={pending}>
      {pending ? t('login.signingIn') : t('login.signIn')}
    </Button>
  );
}

export function LoginForm({ next, reason }: { next?: string; reason?: string }) {
  const t = useT();
  const [state, action] = useActionState<LoginState, FormData>(signIn, { error: null });

  // The action returns a dictionary key, not a sentence — the server has no
  // business deciding which language the message is written in.
  const message =
    state.error ?? (reason === 'deactivated' ? 'login.deactivated' : null);

  return (
    <form action={action} className="mt-8">
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <div className="mb-5">
        <label htmlFor="email" className="eyebrow mb-1.5 block">
          {t('login.email')}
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
          placeholder={t('login.emailPlaceholder')}
        />
      </div>

      <div className="mb-6">
        <label htmlFor="password" className="eyebrow mb-1.5 block">
          {t('login.password')}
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
          {t(message)}
        </p>
      ) : null}

      <Submit />

      {/* The toggle sits inside the form because this is the one screen where
          someone might arrive not reading the language it is set to. */}
      <div className="mt-8 flex items-center justify-center">
        <div className="rounded-md bg-steel px-1.5 py-1">
          <LanguageToggle surface="field" />
        </div>
      </div>
    </form>
  );
}
