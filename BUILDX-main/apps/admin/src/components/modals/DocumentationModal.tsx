'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useBuildX } from '@/context/BuildXContext';

export function DocumentationModal() {
  const { docsModalOpen, setDocsModalOpen, navigate, state } = useBuildX();

  const guides = [
    {
      title: '01. Student Onboarding & Account Governance',
      body: 'Add students individually or filter by department, enrollment year, and status. Use bulk selection checkboxes to activate, suspend, or export student rosters to CSV.',
      action: { label: 'Open Students', path: '/students' },
    },
    {
      title: '02. Project Review & Approval Pipeline',
      body: 'Inspect student project abstracts, preview attached PDF specifications, post review feedback visible to supervisors, and record approval decisions with full audit timestamps.',
      action: { label: 'Review Projects', path: '/projects' },
    },
    {
      title: '03. Department & Principal Assignment',
      body: 'Track departmental enrollment relative to campus capacity, assign Heads of Department to vacant units, and provision or pause Principal logins per institution.',
      action: { label: 'Manage Departments', path: '/departments' },
    },
    {
      title: '04. Email Management, Audit Logs & Settings',
      body: 'Manage inbox threads, send targeted or institutional bulk emails, upload files for external bulk mail, inspect audit trails, and manage institution defaults and 2FA policies.',
      action: { label: 'Open Email Management', path: '/email' },
    },
    {
      title: '05. Ticket Management & Support Operations',
      body: 'Track linked Project Review tickets, Student Support issues, Team Requests, and phone-logged requests across six queues with role-based assignment, private internal notes, and full closure/reopening audit trails.',
      action: { label: 'Open Ticket Management', path: '/tickets' },
    },
  ];

  return (
    <Dialog open={docsModalOpen} onOpenChange={setDocsModalOpen}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{state.settings.general.platformName} Administrator Guide</DialogTitle>
          <DialogDescription>
            Operational handbook for institutional administrators and reviewers.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
          {guides.map((g) => (
            <div
              key={g.title}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="text-sm font-semibold text-slate-900">{g.title}</h3>
                <button
                  type="button"
                  onClick={() => {
                    setDocsModalOpen(false);
                    navigate(g.action.path);
                  }}
                  className="self-start text-xs font-medium text-[var(--bx-accent-soft-text)] hover:underline whitespace-nowrap cursor-pointer"
                >
                  {g.action.label} →
                </button>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{g.body}</p>
            </div>
          ))}
        </div>
        <DialogFooter className="items-center justify-between sm:justify-between">
          <span className="text-xs text-slate-500">
            Support contact:{' '}
            <strong className="text-slate-800">{state.settings.general.supportEmail}</strong>
          </span>
          <Button type="button" variant="outline" onClick={() => setDocsModalOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
