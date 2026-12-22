'use client';

import * as React from 'react';
import type { Department } from '@/types/buildx';

export function DepartmentDownload({ departments }: { departments: Department[] }) {
  const [code, setCode] = React.useState('ALL');
  const href = (type: string) =>
    `/api/reports/export?type=${type}&department=${encodeURIComponent(code)}`;
  const link = 'rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium hover:bg-slate-50';
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <select
        aria-label="Department"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5"
      >
        <option value="ALL">All departments</option>
        {departments.map((d) => (
          <option key={d.id} value={d.code}>
            {d.code} · {d.name}
          </option>
        ))}
      </select>
      <a className={link} href={href('dept-projects')} download>Download projects CSV</a>
      <a className={link} href={href('dept-students')} download>Download students CSV</a>
    </div>
  );
}
