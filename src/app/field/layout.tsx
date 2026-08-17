import Link from 'next/link';
import { requirePageRole } from '@/lib/auth';
import { signOut } from '@/app/(auth)/login/actions';
import { FieldNav } from '@/components/field/field-nav';

export default async function FieldLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageRole('any');

  return (
    <div data-surface="field" className="flex min-h-dvh flex-col bg-base">
      <header className="flex h-14 shrink-0 items-center gap-4 bg-steel px-4 text-steel-soft">
        <Link
          href="/field/today"
          className="flex min-h-[44px] items-center text-f-small font-extrabold tracking-tight text-raised"
        >
          Waste Ops
        </Link>
        <FieldNav />
        <div className="ml-auto flex items-center gap-3">
          {user.role === 'admin' ? (
            <Link
              href="/admin/day"
              className="min-h-[44px] flex items-center text-tiny font-semibold text-hivis underline-offset-4 hover:underline"
            >
              Back to dispatch
            </Link>
          ) : null}
          <form action={signOut}>
            <button
              type="submit"
              className="min-h-[44px] rounded-md border border-steel-soft/25 px-3 text-tiny font-semibold text-steel-soft hover:border-hivis hover:text-hivis"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>

      {user.role === 'admin' ? (
        <p className="bg-hivis-soft px-4 py-1.5 text-tiny font-medium text-hivis-deep">
          You are looking at the driver view. Anything you do here is recorded against your account.
        </p>
      ) : null}

      <main className="flex min-h-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
