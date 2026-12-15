import * as React from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Breadcrumb({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      {children}
    </nav>
  );
}

export function BreadcrumbList({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <ol className={cn('flex flex-wrap items-center gap-1.5 text-xs text-slate-500', className)}>
      {children}
    </ol>
  );
}

export function BreadcrumbItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <li className={cn('inline-flex items-center gap-1.5', className)}>{children}</li>;
}

export function BreadcrumbLink({
  href,
  onClick,
  children,
  className,
}: {
  href: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      onClick={onClick}
      className={cn('transition-colors hover:text-slate-900', className)}
    >
      {children}
    </a>
  );
}

export function BreadcrumbPage({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span aria-current="page" className={cn('font-medium text-slate-900', className)}>
      {children}
    </span>
  );
}

export function BreadcrumbSeparator({ className }: { className?: string }) {
  return (
    <li
      role="presentation"
      aria-hidden="true"
      className={cn('text-slate-400', className)}
    >
      <ChevronRight className="h-3.5 w-3.5" />
    </li>
  );
}
