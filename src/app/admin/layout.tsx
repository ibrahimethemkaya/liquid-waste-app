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
          from the day's work and never competes with it for attention. */}
      <header className="flex h-12 shrink-0 items-center gap-6 bg-steel px-4 text-steel-soft">
        <Link href="/admin/day" className="flex items-baseline gap-2">
          <span className="text-lead font-extrabold tracking-tight text-raised">Waste Ops</span>
          <span className="hidden text-micro font-medium uppercase tracking-[0.14em] text-steel-soft/70 xl:inline">
            {publicEnv.NEXT_PUBLIC_COMPANY_NAME}
          </span>
        </Link>

        <AdminNav />

        <div className="ml-auto flex items-center gap-3">
          <LanguageToggle surface="admin" />
          <Link
            href="/field/today"
            className="text-tiny font-medium text-steel-soft/80 underline-offset-4 hover:text-raised hover:underline"
          >
            {t('nav.viewFieldScreens')}
          </Link>
          <span className="hidden items-center gap-2 text-tiny text-steel-soft/80 lg:flex">
            {user.fullName}
          </span>
          <form action={signOut}>
            <button
              type="submit"
              className="h-7 rounded-sm border border-steel-soft/25 px-2.5 text-tiny font-medium text-steel-soft hover:border-hivis hover:text-hivis"
            >
              {t('common.signOut')}
            </button>
          </form>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
