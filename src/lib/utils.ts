import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * tailwind-merge only knows Tailwind's own scales. Our type scale is custom
 * (`text-body`, `text-f-lead`, …) and so are our colours (`text-on-hivis`), and
 * without this it cannot tell one from the other: it treats them as one
 * conflicting group and silently drops whichever came first. That is how a
 * primary button ends up with no text colour at all.
 *
 * So the font-size group is declared explicitly. Everything else `text-*` is
 * then unambiguously a colour.
 */
const twMerge = extendTailwindMerge({
  override: {
    classGroups: {
      'font-size': [
        {
          text: [
            'micro',
            'tiny',
            'small',
            'body',
            'lead',
            'title',
            'display',
            'f-small',
            'f-body',
            'f-lead',
            'f-title',
            'f-display',
            'f-huge',
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** US phone number, displayed the way a driver expects to read it. */
export function formatPhone(raw: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (national.length !== 10) return raw;
  return `(${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`;
}

export function telHref(raw: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  return digits.length ? `tel:+${digits.length === 10 ? '1' : ''}${digits}` : null;
}

/** City extracted from a single-line US address, for the compact stop list. */
export function cityFromAddress(address: string): string {
  const parts = address.split(',').map((p) => p.trim());
  return parts.length >= 2 ? (parts[parts.length - 2] ?? address) : address;
}

export function formatGallons(value: string | number | null): string {
  if (value === null) return '—';
  const n = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(n)) return '—';
  return n % 1 === 0 ? n.toLocaleString('en-US') : n.toFixed(1);
}

export function formatCoords(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null) return 'No GPS fix';
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}
