import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes, AnchorHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/**
 * Amber is the act-now colour and it is spent sparingly: one primary per
 * screen. On the field surface it carries black text, which is the hazard
 * pairing a driver already reads without thinking, and it is the one hue that
 * survives glare on a windshield-lit iPad.
 */
const button = cva(
  'inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap rounded-md ' +
    'transition-[background-color,border-color,transform] duration-100 ' +
    'disabled:pointer-events-none disabled:opacity-40 active:translate-y-px',
  {
    variants: {
      variant: {
        primary: 'bg-hivis text-on-hivis border border-hivis-deep hover:bg-hivis-deep',
        steel: 'bg-steel text-raised border border-steel hover:bg-steel-mid',
        outline: 'bg-raised text-ink border border-line-strong hover:bg-sunken',
        ghost: 'bg-transparent text-ink-muted border border-transparent hover:bg-sunken hover:text-ink',
        danger: 'bg-raised text-skipped border border-skipped/40 hover:bg-skipped-soft',
      },
      size: {
        sm: 'h-7 px-2.5 text-tiny',
        md: 'h-9 px-3.5 text-small',
        lg: 'h-11 px-5 text-body',
        /** Field: the smallest a driver's thumb ever gets. */
        touch: 'min-h-[44px] px-5 text-f-small',
        /** Field: the one action that ends a step. */
        act: 'min-h-[64px] px-6 text-f-lead tracking-tight',
      },
      full: { true: 'w-full', false: '' },
    },
    defaultVariants: { variant: 'outline', size: 'md', full: false },
  },
);

export type ButtonVariants = VariantProps<typeof button>;

export function Button({
  className,
  variant,
  size,
  full,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & ButtonVariants) {
  return <button className={cn(button({ variant, size, full }), className)} {...props} />;
}

export function LinkButton({
  className,
  variant,
  size,
  full,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & ButtonVariants) {
  return <a className={cn(button({ variant, size, full }), className)} {...props} />;
}

export { button as buttonClass };
