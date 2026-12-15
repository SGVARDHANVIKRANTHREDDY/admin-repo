'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface DropdownContextValue {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const DropdownContext = React.createContext<DropdownContextValue>({
  open: false,
  setOpen: () => {},
});

export function DropdownMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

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
    <DropdownContext.Provider value={{ open, setOpen }}>
      <div ref={rootRef} className="relative inline-flex">
        {children}
      </div>
    </DropdownContext.Provider>
  );
}

export function DropdownMenuTrigger({
  render,
  children,
}: {
  render?: React.ReactElement<Record<string, unknown>>;
  children?: React.ReactNode;
}) {
  const { open, setOpen } = React.useContext(DropdownContext);
  if (render && React.isValidElement(render)) {
    const existingOnClick = render.props.onClick as ((e: React.MouseEvent) => void) | undefined;
    return React.cloneElement(render, {
      'aria-expanded': open,
      'aria-haspopup': 'menu',
      onClick: (e: React.MouseEvent) => {
        existingOnClick?.(e);
        setOpen((prev) => !prev);
      },
      children,
    });
  }
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-haspopup="menu"
      onClick={() => setOpen((prev) => !prev)}
      className="cursor-pointer"
    >
      {children}
    </button>
  );
}

export function DropdownMenuContent({
  align = 'end',
  className,
  children,
}: {
  align?: 'start' | 'end';
  className?: string;
  children: React.ReactNode;
}) {
  const { open } = React.useContext(DropdownContext);
  if (!open) return null;
  return (
    <div
      role="menu"
      className={cn(
        'absolute top-full z-50 mt-1.5 min-w-[11rem] rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg',
        align === 'end' ? 'right-0' : 'left-0',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function DropdownMenuItem({
  variant = 'default',
  onClick,
  className,
  children,
}: {
  variant?: 'default' | 'destructive';
  onClick?: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  const { setOpen } = React.useContext(DropdownContext);
  return (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        onClick?.();
        setOpen(false);
      }}
      className={cn(
        'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer',
        variant === 'destructive'
          ? 'text-rose-700 hover:bg-rose-50'
          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function DropdownMenuLabel({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('px-2.5 py-1 text-[11px] font-semibold text-slate-400', className)}>
      {children}
    </div>
  );
}

export function DropdownMenuGroup({ children }: { children: React.ReactNode }) {
  return <div className="space-y-0.5">{children}</div>;
}

export function DropdownMenuSeparator() {
  return <div role="separator" className="my-1 h-px bg-slate-100" />;
}
