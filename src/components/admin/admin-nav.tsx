'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/admin/day', label: 'Day board' },
  { href: '/admin/map', label: 'Locations' },
  { href: '/admin/users', label: 'People' },
] as const;

export function AdminNav() {
  const pathname = usePathname();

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
            {tab.label}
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
