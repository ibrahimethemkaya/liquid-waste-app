'use client';

import { useEffect, useRef, useState } from 'react';
import { Search, Loader2 } from 'lucide-react';
import { useT } from '@/lib/i18n/provider';

type Result = { label: string; lat: number; lng: number };

/** Jump the map to an address. Goes through our own /api/geocode rather than
 *  calling Mapbox from the browser. */
export function MapSearch({ onPick }: { onPick: (coords: { lat: number; lng: number }) => void }) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (query.trim().length < 3) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setBusy(true);
      try {
        const response = await fetch(`/api/geocode?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as { results?: Result[] };
        setResults(data.results ?? []);
        setOpen(true);
      } catch {
        // An aborted keystroke is not a failure worth showing anyone.
      } finally {
        setBusy(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="relative w-[min(22rem,calc(100vw-1.5rem))]">
      <div className="flex h-9 items-center gap-2 rounded-md border border-line bg-raised px-3 shadow-strip">
        {busy ? (
          <Loader2 className="size-3.5 shrink-0 animate-spin text-ink-faint" aria-hidden />
        ) : (
          <Search className="size-3.5 shrink-0 text-ink-faint" aria-hidden />
        )}
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => setOpen(true)}
          placeholder={t('map.findAddress')}
          aria-label={t('map.findAddress')}
          className="w-full bg-transparent text-body text-ink placeholder:text-ink-faint focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
            }}
            className="text-micro font-semibold uppercase tracking-wider text-ink-faint hover:text-ink"
          >
            {t('map.clear')}
          </button>
        ) : null}
      </div>

      {open && results.length > 0 ? (
        <ul className="absolute inset-x-0 top-11 z-10 overflow-hidden rounded-md border border-line bg-raised shadow-panel">
          {results.map((result) => (
            <li key={`${result.lat},${result.lng}`}>
              <button
                type="button"
                onClick={() => {
                  onPick({ lat: result.lat, lng: result.lng });
                  setOpen(false);
                }}
                className="block w-full px-3 py-2 text-left text-small hover:bg-sunken"
              >
                {result.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
