'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface PopoverContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const PopoverContext = React.createContext<PopoverContextValue>({
  open: false,
  setOpen: () => {},
});

export function Popover({
  open: controlledOpen,
  onOpenChange,
  children,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [controlledOpen, onOpenChange],
  );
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
  }, [open, setOpen]);

  return (
    <PopoverContext.Provider value={{ open, setOpen }}>
      <div ref={rootRef} className="relative inline-flex">
        {children}
      </div>
    </PopoverContext.Provider>
  );
}

export function PopoverTrigger({
  render,
  children,
}: {
  render?: React.ReactElement<Record<string, unknown>>;
  children?: React.ReactNode;
}) {
  const { open, setOpen } = React.useContext(PopoverContext);
  if (render && React.isValidElement(render)) {
    const existingOnClick = render.props.onClick as ((e: React.MouseEvent) => void) | undefined;
    return React.cloneElement(render, {
      'aria-expanded': open,
      onClick: (e: React.MouseEvent) => {
        existingOnClick?.(e);
        setOpen(!open);
      },
      children,
    });
  }
  return (
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
      {children}
    </button>
  );
}

export function PopoverContent({
  align = 'end',
  className,
  children,
}: {
  align?: 'start' | 'end';
  className?: string;
  children: React.ReactNode;
}) {
  const { open } = React.useContext(PopoverContext);
  if (!open) return null;
  return (
    <div
      className={cn(
        'absolute top-full z-50 mt-2 rounded-xl border border-slate-200 bg-white shadow-lg',
        align === 'end' ? 'right-0' : 'left-0',
        className,
      )}
    >
      {children}
    </div>
  );
}
