'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, MapPin, Users } from 'lucide-react';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/admin/day', key: 'nav.dayBoard', Icon: CalendarDays },
  { href: '/admin/map', key: 'nav.locations', Icon: MapPin },
  { href: '/admin/users', key: 'nav.people', Icon: Users },
] as const;

/**
 * Two renderings of the same three destinations: a row of tabs in the command
 * bar on a large screen, and a bottom bar on a phone where the top of the
 * screen is out of thumb reach.
 *
 * Icons appear only in the bottom bar. In the command bar the words are enough
 * and an icon beside each one would just be noise at 13px.
 */
export function AdminNav({ variant = 'top' }: { variant?: 'top' | 'bottom' }) {
  const pathname = usePathname();
  const t = useT();

  if (variant === 'bottom') {
    return (
      <>
        {TABS.map(({ href, key, Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex flex-1 flex-col items-center justify-center gap-0.5 text-micro font-semibold',
                active ? 'text-raised' : 'text-steel-soft/70',
              )}
            >
              <Icon className="size-5" aria-hidden />
              <span className="max-w-full truncate px-1">{t(key)}</span>
              {active ? (
                <span className="absolute inset-x-4 top-0 h-[3px] rounded-b-sm bg-hivis" aria-hidden />
              ) : null}
            </Link>
          );
        })}
      </>
    );
  }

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
