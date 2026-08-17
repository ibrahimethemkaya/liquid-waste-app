import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

const base =
  'w-full rounded-md border border-line-strong bg-raised px-3 text-ink ' +
  'placeholder:text-ink-faint focus:border-hivis focus:outline-none';

export function Label({
  children,
  htmlFor,
  hint,
  className,
}: {
  children: ReactNode;
  htmlFor?: string;
  hint?: string;
  className?: string;
}) {
  return (
    <label htmlFor={htmlFor} className={cn('block', className)}>
      <span className="eyebrow block mb-1">{children}</span>
      {hint ? <span className="block text-tiny text-ink-faint mb-1.5">{hint}</span> : null}
    </label>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(base, 'h-9 text-body', className)} {...props} />;
}

/** Numeric fields are instruments: mono, tabular, right-aligned so digits line
 *  up when the eye scans a column of them. */
export function NumberInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      inputMode="decimal"
      autoComplete="off"
      className={cn(base, 'data h-9 text-body text-right', className)}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(base, 'py-2 text-body leading-relaxed', className)} rows={3} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(base, 'h-9 text-body appearance-none pr-8', className)} {...props}>
      {children}
    </select>
  );
}

export function FieldRow({
  label,
  hint,
  children,
  error,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  error?: string | null;
}) {
  return (
    <div className="mb-3">
      <Label hint={hint}>{label}</Label>
      {children}
      {error ? <p className="mt-1 text-tiny text-skipped">{error}</p> : null}
    </div>
  );
}
