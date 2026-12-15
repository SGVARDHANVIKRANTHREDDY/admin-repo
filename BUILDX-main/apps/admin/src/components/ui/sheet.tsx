'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

const SheetContext = React.createContext<{ onClose: () => void }>({ onClose: () => {} });

const subscribeNoop = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

export function Sheet({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const mounted = React.useSyncExternalStore(
    subscribeNoop,
    getClientMounted,
    getServerMounted,
  );

  React.useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onOpenChange]);

  if (!mounted || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />
      <SheetContext.Provider value={{ onClose: () => onOpenChange(false) }}>
        {children}
      </SheetContext.Provider>
    </div>,
    document.body,
  );
}

export function SheetContent({
  side = 'right',
  showCloseButton = true,
  className,
  children,
}: {
  side?: 'left' | 'right';
  showCloseButton?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const { onClose } = React.useContext(SheetContext);
  return (
    <div
      role="dialog"
      aria-modal="true"
      className={cn(
        'relative z-10 flex h-full w-full max-w-md flex-col overflow-y-auto bg-white shadow-xl',
        side === 'left' ? 'mr-auto border-r border-slate-200' : 'ml-auto border-l border-slate-200',
        className,
      )}
    >
      {showCloseButton && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="absolute top-3.5 right-3.5 z-20 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      {children}
    </div>
  );
}

export function SheetHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('space-y-1 p-5 pb-3 pr-10', className)} {...props} />;
}

export function SheetTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn('font-display text-base font-semibold text-slate-900', className)}
      {...props}
    />
  );
}

export function SheetDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-xs text-slate-500', className)} {...props} />;
}
