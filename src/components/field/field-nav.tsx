'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ListOrdered, Map } from 'lucide-react';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/field/today', key: 'nav.myDay', Icon: ListOrdered },
  { href: '/field/map', key: 'nav.map', Icon: Map },
] as const;

export function FieldNav() {
  const pathname = usePathname();
  const t = useT();

  return (
    <nav className="flex h-full items-stretch gap-1">
      {TABS.map(({ href, key, Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex min-w-[5.5rem] items-center justify-center gap-2 px-3 text-f-small font-semibold',
              active ? 'text-raised' : 'text-steel-soft/70',
            )}
          >
            <Icon className="size-5" aria-hidden />
            {t(key)}
            {active ? (
              <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-sm bg-hivis" aria-hidden />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
