'use client';

import { Delete } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Gallons pumped, entered against the tank's own capacity.
 *
 * Two things earn their place here. The gauge, because a driver knows the
 * answer as a fraction of the tank before they know it as a number, and seeing
 * the bar overshoot catches a typo the digits alone would not. And the keypad,
 * because the iPad's own numeric keyboard takes half the screen and puts the
 * decimal point somewhere different depending on the locale.
 */

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'] as const;

export function GallonsInput({
  value,
  capacityGallons,
  onChange,
}: {
  value: string;
  capacityGallons: number;
  onChange: (next: string) => void;
}) {
  const entered = Number(value);
  const valid = value !== '' && Number.isFinite(entered);
  const fraction = valid && capacityGallons > 0 ? entered / capacityGallons : 0;
  const over = fraction > 1.05;

  function press(key: string) {
    if (key === '.' && value.includes('.')) return;
    if (value.replace('.', '').length >= 7) return;
    // Leading zeros are noise on a readout.
    const next = value === '0' && key !== '.' ? key : value + key;
    onChange(next);
  }

  const quickFills = [
    Math.round(capacityGallons * 0.25),
    Math.round(capacityGallons * 0.5),
    Math.round(capacityGallons * 0.75),
    capacityGallons,
  ].filter((v, index, all) => v > 0 && all.indexOf(v) === index);

  return (
    <div>
      <div className="rounded-lg border-2 border-line-strong bg-raised p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Gallons pumped</p>
            <p className="data mt-1 text-f-huge font-bold leading-none tabular-nums">
              {value || '0'}
            </p>
          </div>
          <p className="data pb-1 text-f-body text-ink-muted">
            of {capacityGallons.toLocaleString('en-US')} gal
          </p>
        </div>

        <div className="gauge mt-3" aria-hidden>
          <div
            className={cn('gauge-fill', over && 'bg-skipped')}
            style={{ width: `${Math.min(Math.max(fraction, 0), 1) * 100}%` }}
          />
        </div>

        {over ? (
          <p className="mt-2 text-f-small font-semibold text-skipped">
            That is more than the tank holds. Check the reading before you continue.
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          {quickFills.map((amount) => (
            <button
              key={amount}
              type="button"
              onClick={() => onChange(String(amount))}
              className="data min-h-[44px] rounded-md border border-line-strong bg-base px-4 text-f-small font-semibold hover:border-hivis"
            >
              {amount.toLocaleString('en-US')}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => press(key)}
            className="data min-h-[60px] rounded-md border border-line-strong bg-raised text-f-title font-semibold hover:border-hivis active:bg-sunken"
          >
            {key}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange(value.slice(0, -1))}
          aria-label="Delete last digit"
          className="grid min-h-[60px] place-items-center rounded-md border border-line-strong bg-sunken hover:border-hivis"
        >
          <Delete className="size-6" aria-hidden />
        </button>
      </div>
    </div>
  );
}
