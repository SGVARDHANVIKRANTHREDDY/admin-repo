'use client';

import React from 'react';
import Image from 'next/image';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getInitials } from '@/lib/analytics';

export function AvatarMonogram({
  name,
  tone = 'accent',
  size = 'md',
}: {
  name: string;
  tone?: 'slate' | 'accent' | 'indigo' | 'amber' | 'emerald';
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-[11px]'
      : size === 'lg'
        ? 'h-12 w-12 text-sm'
        : 'h-9 w-9 text-xs';

  const toneClass =
    tone === 'accent'
      ? 'bg-[#e6f0ff] text-[#1d4ed8] border border-blue-200/80'
      : tone === 'indigo'
        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/80'
        : tone === 'amber'
          ? 'bg-amber-50 text-amber-800 border border-amber-200/80'
          : tone === 'emerald'
            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
            : 'bg-slate-100 text-slate-700 border border-slate-200/80';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${sizeClass} ${toneClass}`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}

const STATUS_STYLE_MAP: Record<string, { badge: string; dot: string }> = {
  Active: {
    badge: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  Approved: {
    badge: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  Verified: {
    badge: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  Sent: {
    badge: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  'Under Review': {
    badge: 'border-blue-200/80 bg-blue-50 text-[#1d4ed8]',
    dot: 'bg-[#1a73e8]',
  },
  Submitted: {
    badge: 'border-blue-200/80 bg-blue-50 text-[#1d4ed8]',
    dot: 'bg-[#1a73e8]',
  },
  'Comment Added': {
    badge: 'border-indigo-200/80 bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  'Project Updated': {
    badge: 'border-sky-200/80 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  'Account Updated': {
    badge: 'border-blue-200/80 bg-blue-50 text-[#1d4ed8]',
    dot: 'bg-[#1a73e8]',
  },
  'Settings Updated': {
    badge: 'border-slate-200 bg-slate-100 text-slate-700',
    dot: 'bg-slate-500',
  },
  'Email Sent': {
    badge: 'border-sky-200/80 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  'Access & Roles': {
    badge: 'border-indigo-200/80 bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  Pending: {
    badge: 'border-amber-200/80 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  'Pending Review': {
    badge: 'border-amber-200/80 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  'Revision Required': {
    badge: 'border-orange-200/80 bg-orange-50 text-orange-800',
    dot: 'bg-orange-500',
  },
  Inactive: {
    badge: 'border-slate-200 bg-slate-100 text-slate-600',
    dot: 'bg-slate-400',
  },
  Paused: {
    badge: 'border-slate-200 bg-slate-100 text-slate-600',
    dot: 'bg-slate-400',
  },
  Suspended: {
    badge: 'border-rose-200/80 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
  Rejected: {
    badge: 'border-rose-200/80 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
  // Ticket statuses & priorities
  New: {
    badge: 'border-sky-200/80 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  Assigned: {
    badge: 'border-indigo-200/80 bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  'In Progress': {
    badge: 'border-blue-200/80 bg-blue-50 text-[#1d4ed8]',
    dot: 'bg-[#1a73e8]',
  },
  'Waiting for Student': {
    badge: 'border-amber-200/80 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  Resolved: {
    badge: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  Closed: {
    badge: 'border-slate-200 bg-slate-100 text-slate-600',
    dot: 'bg-slate-400',
  },
  Reopened: {
    badge: 'border-indigo-200/80 bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  Low: {
    badge: 'border-slate-200 bg-slate-50 text-slate-600',
    dot: 'bg-slate-400',
  },
  Normal: {
    badge: 'border-sky-200/80 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  High: {
    badge: 'border-orange-200/80 bg-orange-50 text-orange-700',
    dot: 'bg-orange-500',
  },
  Urgent: {
    badge: 'border-rose-200/80 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
  'Ticket Created': {
    badge: 'border-sky-200/80 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  'Ticket Assigned': {
    badge: 'border-indigo-200/80 bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  'Ticket Updated': {
    badge: 'border-blue-200/80 bg-blue-50 text-[#1d4ed8]',
    dot: 'bg-[#1a73e8]',
  },
  'Ticket Resolved': {
    badge: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  'Ticket Closed': {
    badge: 'border-slate-200 bg-slate-100 text-slate-600',
    dot: 'bg-slate-400',
  },
  'Ticket Reopened': {
    badge: 'border-indigo-200/80 bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  Draft: {
    badge: 'border-slate-200 bg-slate-100 text-slate-700',
    dot: 'bg-slate-400',
  },
  Published: {
    badge: 'border-blue-200/80 bg-blue-50 text-[#1d4ed8]',
    dot: 'bg-[#1a73e8]',
  },
  Ongoing: {
    badge: 'border-indigo-200/80 bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  Completed: {
    badge: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  Cancelled: {
    badge: 'border-rose-200/80 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
  Archived: {
    badge: 'border-slate-200 bg-slate-100 text-slate-600',
    dot: 'bg-slate-400',
  },
  Confirmed: {
    badge: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  'Pending Approval': {
    badge: 'border-amber-200/80 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  Present: {
    badge: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  Absent: {
    badge: 'border-rose-200/80 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
  Unmarked: {
    badge: 'border-slate-200 bg-slate-50 text-slate-600',
    dot: 'bg-slate-400',
  },
  Overdue: {
    badge: 'border-rose-200/80 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
  Generated: {
    badge: 'border-sky-200/80 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  Queued: {
    badge: 'border-amber-200/80 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  Sending: {
    badge: 'border-blue-200/80 bg-blue-50 text-[#1d4ed8]',
    dot: 'bg-[#1a73e8]',
  },
  Recruiting: {
    badge: 'border-blue-200/80 bg-blue-50 text-[#1d4ed8]',
    dot: 'bg-[#1a73e8]',
  },
  President: {
    badge: 'border-blue-200/80 bg-[#e6f0ff] text-[#1d4ed8]',
    dot: 'bg-[#1a73e8]',
  },
  'Vice President': {
    badge: 'border-indigo-200/80 bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  'Core Member': {
    badge: 'border-sky-200/80 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  Executive: {
    badge: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  Member: {
    badge: 'border-slate-200 bg-slate-100 text-slate-700',
    dot: 'bg-slate-400',
  },
  'Organization Created': {
    badge: 'border-blue-200/80 bg-blue-50 text-[#1d4ed8]',
    dot: 'bg-[#1a73e8]',
  },
  'Organization Updated': {
    badge: 'border-sky-200/80 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  'Organization Roster Updated': {
    badge: 'border-indigo-200/80 bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  Delivered: {
    badge: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  Failed: {
    badge: 'border-rose-200/80 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
  'Resend Pending': {
    badge: 'border-orange-200/80 bg-orange-50 text-orange-700',
    dot: 'bg-orange-500',
  },
  Valid: {
    badge: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  Revoked: {
    badge: 'border-rose-200/80 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
};

export function StatusTag({ status }: { status: string }) {
  const tone = STATUS_STYLE_MAP[status] ?? {
    badge: 'border-slate-200 bg-slate-100 text-slate-700',
    dot: 'bg-slate-400',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${tone.badge}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} aria-hidden="true" />
      {status}
    </span>
  );
}

export type StatTone = 'blue' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'slate';

const STAT_TONE_STYLES: Record<StatTone, string> = {
  blue: 'bg-blue-50 text-[#1a73e8] ring-1 ring-blue-100',
  emerald: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100',
  amber: 'bg-amber-50 text-amber-600 ring-1 ring-amber-100',
  rose: 'bg-rose-50 text-rose-600 ring-1 ring-rose-100',
  indigo: 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100',
  slate: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200/80',
};

export function SummaryStatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'blue',
  active = false,
  onClick,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: StatTone;
  active?: boolean;
  onClick?: () => void;
}) {
  const content = (
    <div className="flex items-center gap-3.5">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${STAT_TONE_STYLES[tone]}`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="font-display text-2xl font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {value}
        </p>
        <p className="mt-1.5 truncate text-xs font-medium text-slate-500">{label}</p>
        {sublabel && (
          <p className="mt-0.5 truncate text-[11px] text-slate-400">{sublabel}</p>
        )}
      </div>
    </div>
  );

  const baseClass = `rounded-2xl border bg-white p-4 text-left shadow-xs transition-all duration-150 ${
    active
      ? 'border-[#1a73e8] ring-2 ring-[#1a73e8]/15'
      : 'border-slate-200/80 hover:border-blue-200/90'
  }`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${baseClass} w-full cursor-pointer hover:shadow-sm focus-visible:outline-2 focus-visible:outline-[#1a73e8]`}
      >
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
}

export function CampusBannerArtwork({ priority = false }: { priority?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <div className="absolute inset-y-0 right-0 w-full md:w-[62%] lg:w-[56%]">
        <Image
          src="/assets/campus_building_wide.png"
          alt="Build-X Institutional Campus"
          width={759}
          height={269}
          priority={priority}
          className="h-full w-full object-cover object-right opacity-55 md:opacity-85 [mask-image:linear-gradient(to_right,transparent_0%,rgba(0,0,0,0.45)_24%,black_55%)]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#eef5ff] via-[#e6f0ff]/55 to-[#1a73e8]/12" />
      </div>
    </div>
  );
}

export function PageHeroBanner({
  title,
  description,
  icon: Icon,
  illustrationSrc,
  illustrationAlt,
  backLabel,
  onBack,
  actions,
}: {
  title: React.ReactNode;
  description: string;
  icon?: React.ComponentType<{ className?: string }>;
  illustrationSrc?: string;
  illustrationAlt?: string;
  backLabel?: string;
  onBack?: () => void;
  actions?: React.ReactNode;
}) {
  const isCampusBackground = illustrationSrc === '/assets/campus_building_wide.png';
  const isMailIcon = illustrationSrc === '/assets/icon_email_envelope.png';

  return (
    <section className="relative overflow-hidden rounded-2xl border border-blue-200/70 bg-gradient-to-r from-[#eef5ff] via-[#f6f9ff] to-[#e4efff] shadow-xs">
      {isCampusBackground && <CampusBannerArtwork />}

      <div className="relative z-10 flex flex-col justify-between gap-4 px-5 py-5 sm:px-7 sm:py-5 md:flex-row md:items-center">
        <div className="min-w-0 flex-1 space-y-1.5">
          {backLabel && onBack && (
            <button
              type="button"
              onClick={onBack}
              className="mb-1 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 text-xs font-semibold text-[#1a73e8] transition-colors hover:bg-white/70 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {backLabel}
            </button>
          )}
          <div className="flex items-center gap-3">
            {Icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#1a73e8] shadow-xs ring-1 ring-blue-100">
                <Icon className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {title}
              </h1>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:text-[13px]">
                {description}
              </p>
            </div>
          </div>
        </div>

        {(actions || (illustrationSrc && !isCampusBackground)) && (
          <div className="z-10 flex shrink-0 flex-wrap items-center gap-3">
            {illustrationSrc && !isCampusBackground && (
              <div className="hidden shrink-0 items-center justify-center md:flex">
                {isMailIcon ? (
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-blue-200/80 bg-white/95 p-2 shadow-xs">
                    <Image
                      src={illustrationSrc}
                      alt={illustrationAlt ?? 'Email Management'}
                      width={66}
                      height={68}
                      className="h-full w-full object-contain"
                    />
                  </span>
                ) : (
                  <Image
                    src={illustrationSrc}
                    alt={illustrationAlt ?? 'Build-X illustration'}
                    width={260}
                    height={92}
                    className="h-20 w-auto object-contain opacity-95"
                  />
                )}
              </div>
            )}
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}
      </div>
    </section>
  );
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  itemLabel,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  itemLabel: string;
  onPageChange: (next: number) => void;
}) {
  if (totalItems === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-slate-500 tabular-nums">
        Showing <span className="font-semibold text-slate-900">{start}</span>–
        <span className="font-semibold text-slate-900">{end}</span> of{' '}
        <span className="font-semibold text-slate-900">{totalItems}</span> {itemLabel}
      </p>
      <nav aria-label="Pagination" className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
          <Button
            key={num}
            type="button"
            variant={num === page ? 'default' : 'outline'}
            size="sm"
            onClick={() => onPageChange(num)}
            aria-label={`Page ${num}`}
            aria-current={num === page ? 'page' : undefined}
            className="min-w-8 px-2 text-xs tabular-nums"
          >
            {num}
          </Button>
        ))}
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </nav>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <h3 className="font-display text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">{description}</p>
      {actionLabel && onAction && (
        <Button type="button" variant="outline" size="sm" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function resolveProjectThumbnail(category: string, title = ''): string {
  const hay = `${category} ${title}`.toLowerCase();
  if (hay.includes('ai') || hay.includes('machine') || hay.includes('vision') || hay.includes('neural')) {
    return '/assets/project_thumbnail_ai.png';
  }
  if (hay.includes('drone') || hay.includes('iot') || hay.includes('robot') || hay.includes('embed') || hay.includes('uav')) {
    return '/assets/project_thumbnail_drone.png';
  }
  if (hay.includes('cyber') || hay.includes('security') || hay.includes('crypto') || hay.includes('network')) {
    return '/assets/project_thumbnail_cybersecurity.png';
  }
  if (hay.includes('health') || hay.includes('med') || hay.includes('clinic') || hay.includes('bio')) {
    return '/assets/project_thumbnail_healthcare.png';
  }
  if (hay.includes('sustain') || hay.includes('energy') || hay.includes('solar') || hay.includes('green') || hay.includes('env') || hay.includes('agri') || hay.includes('waste')) {
    return '/assets/project_thumbnail_sustainability.png';
  }
  return '/assets/coding_laptop_with_code_badge.png';
}
