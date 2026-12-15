'use client';

import * as React from 'react';
import { Check, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Checkbox({
  checked = false,
  indeterminate = false,
  disabled = false,
  onCheckedChange,
  'aria-label': ariaLabel,
  className,
}: {
  checked?: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  'aria-label'?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onCheckedChange?.(!checked)}
      className={cn(
        'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bx-accent)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
        checked || indeterminate
          ? 'border-[var(--bx-accent)] bg-[var(--bx-accent)] text-white'
          : 'border-slate-300 bg-white hover:border-slate-400',
        className,
      )}
    >
      {indeterminate ? (
        <Minus className="h-3 w-3 stroke-[2.5]" />
      ) : checked ? (
        <Check className="h-3 w-3 stroke-[2.5]" />
      ) : null}
    </button>
  );
}

export function Switch({
  checked = false,
  disabled = false,
  onCheckedChange,
  'aria-label': ariaLabel,
  className,
}: {
  checked?: boolean;
  disabled?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  'aria-label'?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onCheckedChange?.(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bx-accent)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
        checked ? 'bg-[var(--bx-accent)]' : 'bg-slate-200',
        className,
      )}
    >
      <span
        className={cn(
          'pointer-events-none block h-4 w-4 rounded-full bg-white shadow-xs transition-transform',
          checked ? 'translate-x-4' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}
