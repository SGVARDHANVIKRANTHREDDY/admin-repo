'use client';

import React, { useState } from 'react';
import type { MonthlySubmissionPoint } from '@/lib/analytics';
import type { MonthlyMetric, ProjectStatus } from '@/types/buildx';

export function ApprovalBarChart({ data }: { data: MonthlyMetric[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = 50;
  const chartHeight = 190;
  const chartWidth = 540;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const innerW = chartWidth - padLeft - padRight;
  const innerH = chartHeight - padTop - padBottom;
  const groupW = innerW / Math.max(1, data.length);
  const barW = Math.min(14, groupW * 0.22);

  const yTicks = [0, 15, 30, 45];

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        className="h-52 w-full overflow-visible"
        role="img"
        aria-label="Project approval statistics bar chart"
      >
        {yTicks.map((t) => {
          const y = padTop + innerH - (t / maxVal) * innerH;
          return (
            <g key={t}>
              <line
                x1={padLeft}
                y1={y}
                x2={chartWidth - padRight}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono tabular-nums"
              >
                {t}
              </text>
            </g>
          );
        })}

        {data.map((d, idx) => {
          const centerX = padLeft + groupW * idx + groupW / 2;
          const hApp = (d.approved / maxVal) * innerH;
          const hPen = (d.pending / maxVal) * innerH;
          const hRej = (d.rejected / maxVal) * innerH;
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={d.month}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              {isHovered && (
                <rect
                  x={centerX - groupW * 0.42}
                  y={padTop}
                  width={groupW * 0.84}
                  height={innerH}
                  rx={6}
                  fill="#F1F5F9"
                />
              )}
              <rect
                x={centerX - barW * 1.65}
                y={padTop + innerH - hApp}
                width={barW}
                height={Math.max(2, hApp)}
                rx={3}
                fill="#10B981"
              />
              <rect
                x={centerX - barW * 0.5}
                y={padTop + innerH - hPen}
                width={barW}
                height={Math.max(2, hPen)}
                rx={3}
                fill="#F59E0B"
              />
              <rect
                x={centerX + barW * 0.65}
                y={padTop + innerH - hRej}
                width={barW}
                height={Math.max(2, hRej)}
                rx={3}
                fill="#CBD5E1"
              />
              <text
                x={centerX}
                y={chartHeight - 6}
                textAnchor="middle"
                className="fill-slate-500 text-[11px]"
              >
                {d.month}
              </text>
            </g>
          );
        })}
      </svg>
      {hoveredIdx !== null && data[hoveredIdx] && (
        <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 tabular-nums">
          <span className="font-semibold">{data[hoveredIdx].month} 2026</span>
          <span>
            Approved: <strong>{data[hoveredIdx].approved}</strong> · Pending:{' '}
            <strong>{data[hoveredIdx].pending}</strong> · Rejected:{' '}
            <strong>{data[hoveredIdx].rejected}</strong>
          </span>
        </div>
      )}
    </div>
  );
}

const PIPELINE_COLORS: { status: ProjectStatus; color: string }[] = [
  { status: 'Approved', color: '#10B981' },
  { status: 'Under Review', color: 'var(--bx-accent)' },
  { status: 'Pending', color: '#F59E0B' },
  { status: 'Revision Required', color: '#F97316' },
  { status: 'Rejected', color: '#94A3B8' },
];

export function PipelineDonutChart({
  pipeline,
}: {
  pipeline: Record<ProjectStatus, number>;
}) {
  const [hoveredStatus, setHoveredStatus] = useState<ProjectStatus | null>(null);
  const total = Object.values(pipeline).reduce((acc, v) => acc + v, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const { segments } = PIPELINE_COLORS.reduce<{
    offset: number;
    segments: Array<{
      status: ProjectStatus;
      color: string;
      count: number;
      length: number;
      dashOffset: number;
      percent: number;
    }>;
  }>(
    (acc, item) => {
      const count = pipeline[item.status] ?? 0;
      const fraction = total > 0 ? count / total : 0;
      const length = fraction * circumference;
      const dashOffset = -acc.offset;
      const percent = total > 0 ? Math.round(fraction * 100) : 0;
      return {
        offset: acc.offset + length,
        segments: [...acc.segments, { ...item, count, length, dashOffset, percent }],
      };
    },
    { offset: 0, segments: [] },
  );

  const activeSegment = segments.find((s) => s.status === hoveredStatus);

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative flex h-44 w-44 items-center justify-center">
        <svg
          viewBox="0 0 160 160"
          className="h-44 w-44 -rotate-90"
          role="img"
          aria-label="Current pipeline donut chart"
        >
          <circle cx="80" cy="80" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="18" />
          {segments.map((seg) =>
            seg.count > 0 ? (
              <circle
                key={seg.status}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={hoveredStatus === seg.status ? 21 : 18}
                strokeDasharray={`${seg.length} ${circumference}`}
                strokeDashoffset={seg.dashOffset}
                onMouseEnter={() => setHoveredStatus(seg.status)}
                onMouseLeave={() => setHoveredStatus(null)}
                className="cursor-pointer transition-all duration-150"
              />
            ) : null,
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
          <span className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {activeSegment ? activeSegment.count : total}
          </span>
          <span className="text-[11px] font-medium text-slate-500">
            {activeSegment ? activeSegment.status : 'in cycle'}
          </span>
        </div>
      </div>

      <ul className="w-full space-y-2 text-xs">
        {segments.map((seg) => (
          <li
            key={seg.status}
            onMouseEnter={() => setHoveredStatus(seg.status)}
            onMouseLeave={() => setHoveredStatus(null)}
            className={`flex items-center justify-between rounded-md px-1.5 py-0.5 transition-colors ${
              hoveredStatus === seg.status ? 'bg-slate-100 text-slate-900' : 'text-slate-600'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                style={{ backgroundColor: seg.color }}
              />
              <span>{seg.status}</span>
            </span>
            <span className="font-medium text-slate-900 tabular-nums">
              {seg.count}{' '}
              <span className="text-[11px] font-normal text-slate-400">({seg.percent}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RegistrationsAreaChart({ data }: { data: MonthlyMetric[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxReg = Math.max(1000, ...data.map((d) => d.registrations));
  const maxVal = Math.ceil(maxReg / 250) * 250;
  const chartW = 540;
  const chartH = 190;
  const padL = 40;
  const padR = 16;
  const padT = 14;
  const padB = 26;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const points = data.map((d, i) => {
    const x = padL + (i / Math.max(1, data.length - 1)) * innerW;
    const y = padT + innerH - (d.registrations / maxVal) * innerH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';
  const yTicks = [0, Math.round(maxVal * 0.25), Math.round(maxVal * 0.5), Math.round(maxVal * 0.75), maxVal];

  return (
    <div>
      <svg
        viewBox={`0 0 ${chartW} ${chartH}`}
        className="h-52 w-full overflow-visible"
        role="img"
        aria-label="Student registrations per month"
      >
        <defs>
          <linearGradient id="bxRegFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--bx-accent)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--bx-accent)" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {yTicks.map((t) => {
          const y = padT + innerH - (t / maxVal) * innerH;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={chartW - padR}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono tabular-nums"
              >
                {t}
              </text>
            </g>
          );
        })}
        {areaPath && <path d={areaPath} fill="url(#bxRegFill)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="var(--bx-accent)"
            strokeWidth="2.25"
            strokeLinejoin="round"
          />
        )}
        {points.map((pt, idx) => (
          <g
            key={pt.month}
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            className="cursor-pointer"
          >
            <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
            <circle
              cx={pt.x}
              cy={pt.y}
              r={hoveredIdx === idx ? 5.5 : 3.5}
              fill="#ffffff"
              stroke="var(--bx-accent)"
              strokeWidth="2"
            />
            <text
              x={pt.x}
              y={chartH - 6}
              textAnchor="middle"
              className="fill-slate-500 text-[11px]"
            >
              {pt.month}
            </text>
          </g>
        ))}
      </svg>
      {hoveredIdx !== null && points[hoveredIdx] && (
        <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 tabular-nums">
          <span className="font-semibold">{points[hoveredIdx].month} 2026</span>
          <span>
            New accounts: <strong>{points[hoveredIdx].registrations}</strong>
          </span>
        </div>
      )}
    </div>
  );
}

const OVERVIEW_STATUS_META: {
  status: ProjectStatus;
  label: string;
  color: string;
}[] = [
  { status: 'Approved', label: 'Verified', color: '#22c55e' },
  { status: 'Pending', label: 'Pending', color: '#2563eb' },
  { status: 'Under Review', label: 'Under Review', color: '#eab308' },
  { status: 'Revision Required', label: 'Revision Required', color: '#f97316' },
  { status: 'Rejected', label: 'Rejected', color: '#f87171' },
];

export function ProjectApprovalDonutChart({
  pipeline,
}: {
  pipeline: Record<ProjectStatus, number>;
}) {
  const [hoveredStatus, setHoveredStatus] = useState<ProjectStatus | null>(null);
  const total = Object.values(pipeline).reduce((acc, v) => acc + v, 0);
  const radius = 60;
  const circumference = 2 * Math.PI * radius;

  const { segments } = OVERVIEW_STATUS_META.reduce<{
    offset: number;
    segments: Array<{
      status: ProjectStatus;
      label: string;
      color: string;
      count: number;
      length: number;
      dashOffset: number;
      percentLabel: string;
    }>;
  }>(
    (acc, item) => {
      const count = pipeline[item.status] ?? 0;
      const fraction = total > 0 ? count / total : 0;
      const length = fraction * circumference;
      const dashOffset = -acc.offset;
      const percentVal = total > 0 ? (fraction * 100).toFixed(1) : '0.0';
      return {
        offset: acc.offset + length,
        segments: [
          ...acc.segments,
          { ...item, count, length, dashOffset, percentLabel: percentVal },
        ],
      };
    },
    { offset: 0, segments: [] },
  );

  const activeSegment = segments.find((s) => s.status === hoveredStatus);

  return (
    <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
      <div className="relative flex h-48 w-48 shrink-0 items-center justify-center">
        <svg
          viewBox="0 0 176 176"
          className="h-48 w-48 -rotate-90"
          role="img"
          aria-label="Project approval overview donut chart"
        >
          <circle
            cx="88"
            cy="88"
            r={radius}
            fill="none"
            stroke="#eef4ff"
            strokeWidth="24"
          />
          {segments.map((seg) =>
            seg.count > 0 ? (
              <circle
                key={seg.status}
                cx="88"
                cy="88"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={hoveredStatus === seg.status ? 27 : 24}
                strokeDasharray={`${seg.length} ${circumference}`}
                strokeDashoffset={seg.dashOffset}
                onMouseEnter={() => setHoveredStatus(seg.status)}
                onMouseLeave={() => setHoveredStatus(null)}
                className="cursor-pointer transition-all duration-150"
              />
            ) : null,
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
          <span className="font-display text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {activeSegment ? activeSegment.count : total}
          </span>
          <span className="mt-0.5 text-xs font-medium text-slate-500">
            {activeSegment ? activeSegment.label : 'Projects'}
          </span>
        </div>
      </div>

      <ul className="w-full flex-1 space-y-3 text-sm">
        {segments.map((seg) => (
          <li
            key={seg.status}
            onMouseEnter={() => setHoveredStatus(seg.status)}
            onMouseLeave={() => setHoveredStatus(null)}
            className={`flex items-center justify-between gap-3 rounded-lg px-2 py-1 transition-colors cursor-pointer ${
              hoveredStatus === seg.status
                ? 'bg-blue-50/80 text-slate-900'
                : 'text-slate-700'
            }`}
          >
            <span className="inline-flex min-w-0 items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              <span className="truncate text-[13px] font-medium">{seg.label}</span>
            </span>
            <span className="shrink-0 text-[13px] font-bold text-slate-900 tabular-nums">
              {seg.count}{' '}
              <span className="font-normal text-slate-500">({seg.percentLabel}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProjectSubmissionsLineChart({
  data,
}: {
  data: MonthlySubmissionPoint[];
}) {
  const defaultFocusIdx = (() => {
    for (let i = data.length - 1; i >= 0; i -= 1) {
      if (data[i].count > 0) return i;
    }
    return Math.max(0, data.length - 1);
  })();

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const activeIdx = hoveredIdx ?? defaultFocusIdx;

  const rawMax = Math.max(1, ...data.map((d) => d.count));
  const step = rawMax <= 10 ? 2 : rawMax <= 25 ? 5 : rawMax <= 60 ? 15 : 20;
  const maxVal = Math.max(step * 4, Math.ceil(rawMax / step) * step);

  const chartW = 560;
  const chartH = 210;
  const padL = 36;
  const padR = 24;
  const padT = 34;
  const padB = 30;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const points = data.map((d, i) => {
    const x = padL + (i / Math.max(1, data.length - 1)) * innerW;
    const y = padT + innerH - (d.count / maxVal) * innerH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 1, 2, 3, 4].map((k) => Math.round((maxVal / 4) * k));
  const focusPt = points[activeIdx];

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${chartW} ${chartH}`}
        className="h-52 w-full overflow-visible"
        role="img"
        aria-label="Project submissions over the last 6 months"
      >
        <defs>
          <linearGradient id="bxSubFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1a73e8" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#1a73e8" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((t) => {
          const y = padT + innerH - (t / maxVal) * innerH;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={chartW - padR}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[10px] tabular-nums"
              >
                {t}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#bxSubFill)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#1a73e8"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {focusPt && (
          <g transform={`translate(${focusPt.x.toFixed(1)}, ${Math.max(18, focusPt.y - 20).toFixed(1)})`}>
            <rect
              x={-44}
              y={-15}
              width={88}
              height={22}
              rx={6}
              fill="#1a73e8"
            />
            <text
              x={0}
              y={0}
              textAnchor="middle"
              className="fill-white text-[11px] font-semibold tabular-nums"
            >
              {focusPt.count} {focusPt.count === 1 ? 'Project' : 'Projects'}
            </text>
          </g>
        )}

        {points.map((pt, idx) => {
          const isFocus = idx === activeIdx;
          return (
            <g
              key={pt.monthKey}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle cx={pt.x} cy={pt.y} r={16} fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isFocus ? 5.5 : 4}
                fill="#ffffff"
                stroke="#1a73e8"
                strokeWidth={isFocus ? 2.75 : 2.25}
              />
              <text
                x={pt.x}
                y={chartH - 6}
                textAnchor="middle"
                className={`text-[11px] ${
                  isFocus ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                }`}
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
