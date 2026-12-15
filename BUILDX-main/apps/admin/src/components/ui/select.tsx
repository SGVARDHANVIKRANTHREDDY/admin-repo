'use client';

import * as React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SelectContextValue {
  value: string;
  onValueChange?: (value: string) => void;
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  listboxId: string;
}

const SelectContext = React.createContext<SelectContextValue>({
  value: '',
  open: false,
  setOpen: () => {},
  listboxId: '',
});

export function Select({
  value,
  onValueChange,
  children,
}: {
  value: string;
  onValueChange?: (value: string) => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const listboxId = React.useId();

  React.useEffect(() => {
    if (!open) return;
    const handlePointer = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <SelectContext.Provider value={{ value, onValueChange, open, setOpen, listboxId }}>
      <div ref={rootRef} className="relative">
        {children}
      </div>
    </SelectContext.Provider>
  );
}

export function SelectTrigger({
  id,
  'aria-label': ariaLabel,
  className,
  children,
}: {
  id?: string;
  'aria-label'?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { open, setOpen, listboxId } = React.useContext(SelectContext);
  return (
    <button
      id={id}
      type="button"
      role="combobox"
      aria-expanded={open}
      aria-controls={listboxId}
      aria-label={ariaLabel}
      onClick={() => setOpen((o) => !o)}
      className={cn(
        'flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left text-xs text-slate-900 transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-[var(--bx-accent)] cursor-pointer',
        className,
      )}
    >
      <span className="min-w-0 truncate">{children}</span>
      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
    </button>
  );
}

export function SelectValue({ children }: { children?: React.ReactNode; placeholder?: string }) {
  const { value } = React.useContext(SelectContext);
  return <>{children ?? value}</>;
}

export function SelectContent({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const { open, listboxId } = React.useContext(SelectContext);
  if (!open) return null;
  return (
    <div
      id={listboxId}
      role="listbox"
      className={cn(
        'absolute left-0 z-50 mt-1 max-h-60 w-full min-w-[10rem] overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function SelectItem({
  value,
  className,
  children,
}: {
  value: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ctx = React.useContext(SelectContext);
  const selected = ctx.value === value;
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => {
        ctx.onValueChange?.(value);
        ctx.setOpen(false);
      }}
      className={cn(
        'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer',
        selected
          ? 'bg-[var(--bx-accent-soft)] font-semibold text-[var(--bx-accent-soft-text)]'
          : 'text-slate-700 hover:bg-slate-100',
        className,
      )}
    >
      <span className="truncate">{children}</span>
      {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--bx-accent)]" />}
    </button>
  );
}
