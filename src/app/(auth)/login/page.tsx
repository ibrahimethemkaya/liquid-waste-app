import { publicEnv } from '@/lib/env';
import { getT } from '@/lib/i18n/server';
import { LoginForm } from './login-form';

export const metadata = { title: 'Sign in — Waste Ops' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const params = await searchParams;
  const { t } = await getT();

  return (
    <main data-surface="field" className="min-h-dvh bg-base">
      {/* The one place the hazard stripe appears on a calm screen: it marks the
          boundary of the system, the way the band around a tank truck does. */}
      <div className="hazard h-2" aria-hidden />

      <div className="mx-auto flex min-h-[calc(100dvh-0.5rem)] w-[min(30rem,calc(100vw-3rem))] flex-col justify-center py-16">
        <p className="eyebrow">{publicEnv.NEXT_PUBLIC_COMPANY_NAME}</p>
        <h1 className="mt-1 text-f-display font-extrabold leading-[1.05] tracking-tight">
          {t('login.title')}
        </h1>
        <p className="mt-3 text-f-small text-ink-muted">{t('login.subtitle')}</p>

        <LoginForm next={params.next} reason={params.reason} />

        <p className="mt-10 text-tiny text-ink-faint">{t('login.noSignup')}</p>
      </div>
    </main>
  );
}
