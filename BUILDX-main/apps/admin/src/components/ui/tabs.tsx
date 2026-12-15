'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

type TabsVariant = 'underline' | 'pills';

const TabsContext = React.createContext<{
  value: string;
  onValueChange?: (value: string) => void;
  variant: TabsVariant;
}>({ value: '', variant: 'underline' });

export function Tabs({
  value,
  onValueChange,
  variant = 'underline',
  className,
  children,
}: {
  value: string;
  onValueChange?: (value: string) => void;
  variant?: TabsVariant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <TabsContext.Provider value={{ value, onValueChange, variant }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ctx = React.useContext(TabsContext);

  if (ctx.variant === 'pills') {
    return (
      <div
        role="tablist"
        className={cn(
          'inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-[#f4f7fc] p-1',
          className,
        )}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={cn(
        'flex w-full flex-wrap items-center gap-1 border-b border-slate-200/80',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function TabsTrigger({
  value,
  className,
  children,
}: {
  value: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ctx = React.useContext(TabsContext);
  const active = ctx.value === value;

  if (ctx.variant === 'pills') {
    return (
      <button
        type="button"
        role="tab"
        aria-selected={active}
        onClick={() => ctx.onValueChange?.(value)}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--bx-accent)]',
          active
            ? 'bg-white text-[#1d4ed8] shadow-xs font-semibold'
            : 'text-slate-600 hover:text-slate-900',
          className,
        )}
      >
        {children}
      </button>
    );
  }

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={() => ctx.onValueChange?.(value)}
      className={cn(
        'relative -mb-px inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--bx-accent)]',
        active
          ? 'border-[#1a73e8] font-semibold text-[#1a73e8]'
          : 'border-transparent font-medium text-slate-500 hover:border-slate-300 hover:text-slate-800',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function TabsContent({
  value,
  className,
  children,
}: {
  value: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ctx = React.useContext(TabsContext);
  if (ctx.value !== value) return null;
  return (
    <div role="tabpanel" className={className}>
      {children}
    </div>
  );
}
