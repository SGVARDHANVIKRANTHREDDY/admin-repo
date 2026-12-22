'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Search, UserPlus, X } from 'lucide-react';
import { Input, Label } from '@/components/ui/input-primitives';
import { AvatarMonogram } from '@/components/common/UiPrimitives';
import type { Student, UserAccount } from '@/types/buildx';

interface DirectoryPersonPickerProps {
  label?: string;
  placeholder?: string;
  students?: Student[];
  accounts?: UserAccount[];
  selectedHint?: string | null;
  onSelectStudent?: (student: Student) => void;
  onSelectAccount?: (account: UserAccount) => void;
  onClear?: () => void;
}

/**
 * Searchable selector that lets admins pick an existing BuildX student or
 * institutional account to prefill people-assignment forms without retyping.
 */
export function DirectoryPersonPicker({
  label = 'Search Existing BuildX Directory',
  placeholder = 'Search by name, roll no, email, or department...',
  students = [],
  accounts = [],
  selectedHint,
  onSelectStudent,
  onSelectAccount,
  onClear,
}: DirectoryPersonPickerProps) {
  const [query, setQuery] = useState('');
  const [openList, setOpenList] = useState(false);

  const studentMatches = useMemo(() => {
    if (!onSelectStudent || students.length === 0) return [];
    const q = query.trim().toLowerCase();
    return students
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.studentId.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.departmentCode.toLowerCase().includes(q) ||
          (s.phone ?? '').toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [students, query, onSelectStudent]);

  const accountMatches = useMemo(() => {
    if (!onSelectAccount || accounts.length === 0) return [];
    const q = query.trim().toLowerCase();
    return accounts
      .filter((a) => {
        if (!q) return true;
        return (
          a.name.toLowerCase().includes(q) ||
          a.email.toLowerCase().includes(q) ||
          a.role.toLowerCase().includes(q) ||
          (a.title ?? '').toLowerCase().includes(q) ||
          (a.departmentCode ?? '').toLowerCase().includes(q) ||
          (a.studentId ?? '').toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [accounts, query, onSelectAccount]);

  const hasResults = studentMatches.length > 0 || accountMatches.length > 0;

  return (
    <div className="space-y-2 rounded-xl border border-blue-200/80 bg-blue-50/50 p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <Label className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-900">
          <UserPlus className="h-3.5 w-3.5 text-blue-600" />
          {label}
        </Label>
        {selectedHint ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            {selectedHint}
            {onClear && (
              <button
                type="button"
                aria-label="Clear selected person"
                onClick={() => {
                  onClear();
                  setQuery('');
                }}
                className="ml-0.5 rounded-full hover:text-emerald-900"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setOpenList((v) => !v)}
            className="text-[11px] font-medium text-blue-700 hover:underline"
          >
            {openList ? 'Hide list' : 'Browse directory'}
          </button>
        )}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <Input
          type="text"
          value={query}
          onFocus={() => setOpenList(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpenList(true);
          }}
          placeholder={placeholder}
          className="h-8 bg-white pl-8 pr-7 text-xs"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery('')}
            className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {openList && (
        <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
          {!hasResults ? (
            <p className="px-3 py-2.5 text-[11px] text-slate-500">
              No matching records found. You can fill in the details below manually.
            </p>
          ) : (
            <>
              {studentMatches.map((stu) => (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => {
                    onSelectStudent?.(stu);
                    setOpenList(false);
                    setQuery('');
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-blue-50/70"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <AvatarMonogram name={stu.name} size="sm" tone="accent" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{stu.name}</p>
                      <p className="truncate text-[10px] text-slate-500">
                        {stu.studentId} · {stu.email}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                    {stu.departmentCode} · Y{stu.year}
                  </span>
                </button>
              ))}
              {accountMatches.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    onSelectAccount?.(acc);
                    setOpenList(false);
                    setQuery('');
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-blue-50/70"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <AvatarMonogram name={acc.name} size="sm" tone="accent" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{acc.name}</p>
                      <p className="truncate text-[10px] text-slate-500">
                        {acc.email}
                        {acc.title ? ` · ${acc.title}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                    {acc.departmentCode ?? acc.role}
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
