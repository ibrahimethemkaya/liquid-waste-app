'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/admin/day', key: 'nav.dayBoard' },
  { href: '/admin/map', key: 'nav.locations' },
  { href: '/admin/users', key: 'nav.people' },
] as const;

export function AdminNav() {
  const pathname = usePathname();
  const t = useT();

  return (
    <nav className="flex h-full items-stretch gap-0.5">
      {TABS.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex items-center px-3 text-small font-semibold transition-colors',
              active ? 'text-raised' : 'text-steel-soft/70 hover:text-raised',
            )}
          >
            {t(tab.key)}
            {/* The active tab is marked at the bottom edge, where a strip sits
                in its slot on a dispatch board. */}
            {active ? (
              <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-sm bg-hivis" aria-hidden />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
