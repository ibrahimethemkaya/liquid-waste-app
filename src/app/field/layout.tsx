import Link from 'next/link';
import { requirePageRole } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { signOut } from '@/app/(auth)/login/actions';
import { FieldNav } from '@/components/field/field-nav';
import { LanguageToggle } from '@/components/ui/language-toggle';

export default async function FieldLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageRole('any');
  const { t } = await getT();

  return (
    <div data-surface="field" className="flex min-h-dvh flex-col bg-base">
      <header className="flex h-14 shrink-0 items-center gap-2 whitespace-nowrap bg-steel px-3 text-steel-soft sm:gap-4 sm:px-4">
        <Link
          href="/field/today"
          className="flex min-h-[44px] shrink-0 items-center text-f-small font-extrabold tracking-tight text-raised"
        >
          Waste Ops
        </Link>
        <FieldNav />
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <LanguageToggle surface="field" />
          {user.role === 'admin' ? (
            <Link
              href="/admin/day"
              className="hidden min-h-[44px] items-center text-tiny font-semibold text-hivis underline-offset-4 hover:underline lg:flex"
            >
              {t('nav.backToDispatch')}
            </Link>
          ) : null}
          <form action={signOut}>
            <button
              type="submit"
              className="min-h-[44px] rounded-md border border-steel-soft/25 px-3 text-tiny font-semibold text-steel-soft hover:border-hivis hover:text-hivis"
            >
              {t('common.signOut')}
            </button>
          </form>
        </div>
      </header>

      {user.role === 'admin' ? (
        <p className="bg-hivis-soft px-4 py-1.5 text-tiny font-medium text-hivis-deep">
          {t('nav.adminViewingField')}
        </p>
      ) : null}

      <main className="flex min-h-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
