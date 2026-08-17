import Link from 'next/link';
import { requirePageRole } from '@/lib/auth';
import { publicEnv } from '@/lib/env';
import { getT } from '@/lib/i18n/server';
import { signOut } from '@/app/(auth)/login/actions';
import { AdminNav } from '@/components/admin/admin-nav';
import { LanguageToggle } from '@/components/ui/language-toggle';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageRole('admin');
  const { t } = await getT();

  return (
    <div data-surface="admin" className="flex min-h-dvh flex-col bg-base">
      {/* The command bar is the steel band of the truck: it separates the tool
          from the day's work and never competes with it for attention.
          On a phone it keeps only what identifies the app and what switches
          language — the tabs move to a bar at the bottom, within thumb reach. */}
      <header className="flex h-14 shrink-0 items-center gap-3 whitespace-nowrap bg-steel px-3 text-steel-soft md:h-12 md:gap-6 md:px-4">
        <Link href="/admin/day" className="flex shrink-0 items-baseline gap-2">
          <span className="text-lead font-extrabold tracking-tight text-raised">Waste Ops</span>
          <span className="hidden text-micro font-medium uppercase tracking-[0.14em] text-steel-soft/70 xl:inline">
            {publicEnv.NEXT_PUBLIC_COMPANY_NAME}
          </span>
        </Link>

        <div className="hidden h-full md:flex">
          <AdminNav />
        </div>

        <div className="ml-auto flex items-center gap-2 md:gap-3">
          <LanguageToggle surface="admin" />
          <Link
            href="/field/today"
            className="hidden text-tiny font-medium text-steel-soft/80 underline-offset-4 hover:text-raised hover:underline lg:inline"
          >
            {t('nav.viewFieldScreens')}
          </Link>
          <span className="hidden items-center gap-2 text-tiny text-steel-soft/80 xl:flex">
            {user.fullName}
          </span>
          <form action={signOut}>
            <button
              type="submit"
              className="rounded-sm border border-steel-soft/25 px-2.5 py-1.5 text-tiny font-medium text-steel-soft hover:border-hivis hover:text-hivis md:h-7 md:py-0"
            >
              {t('common.signOut')}
            </button>
          </form>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col pb-14 md:pb-0">{children}</main>

      {/* Bottom tab bar, phones only. Thumbs reach the bottom of a phone, not
          the top of it. */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex h-14 border-t border-steel-mid bg-steel md:hidden">
        <AdminNav variant="bottom" />
      </nav>
    </div>
  );
}
