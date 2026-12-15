'use client';

import React, { useMemo, useState } from 'react';
import { Mail, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label, Textarea } from '@/components/ui/input-primitives';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useBuildX } from '@/context/BuildXContext';
import {
  buildProjectDecisionEmail,
  buildRoleFormattedDispatches,
  getProjectAssociatedRecipients,
} from '@/lib/analytics';
import type { ProjectStatus, ProjectSubmission } from '@/types/buildx';

export function ProjectDecisionEmailModal({
  project,
  targetStatus,
  onClose,
}: {
  project: ProjectSubmission | null;
  targetStatus: ProjectStatus | null;
  onClose: () => void;
}) {
  if (!project || !targetStatus) return null;

  return (
    <ProjectDecisionEmailModalInner
      key={`${project.id}:${targetStatus}`}
      project={project}
      targetStatus={targetStatus}
      onClose={onClose}
    />
  );
}

function ProjectDecisionEmailModalInner({
  project,
  targetStatus,
  onClose,
}: {
  project: ProjectSubmission;
  targetStatus: ProjectStatus;
  onClose: () => void;
}) {
  const { state, updateProjectStatus } = useBuildX();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [previewRole, setPreviewRole] = useState<string>('Student');
  const [submitting, setSubmitting] = useState(false);

  const requiresNote = targetStatus === 'Revision Required' || targetStatus === 'Rejected';

  const recipients = useMemo(
    () => getProjectAssociatedRecipients(state, project.id),
    [state, project.id],
  );

  const emailContent = useMemo(
    () =>
      buildProjectDecisionEmail({
        projectTitle: project.title,
        projectCode: project.code,
        status: targetStatus,
        note,
      }),
    [project.title, project.code, targetStatus, note],
  );

  const planned = useMemo(
    () =>
      buildRoleFormattedDispatches(recipients, {
        subject: emailContent.subject,
        body: emailContent.body,
        senderName: state.settings.email.senderName,
        platformName: state.settings.general.platformName,
      }),
    [recipients, emailContent, state.settings.email.senderName, state.settings.general.platformName],
  );

  const titleByStatus: Record<ProjectStatus, string> = {
    Approved: 'Approve Project & Notify Team',
    Rejected: 'Reject Project & Send Reason',
    'Revision Required': 'Request Revision & Notify Team',
    'Under Review': 'Mark Under Review & Notify Team',
    Pending: 'Update Project Status & Notify Team',
  };

  const labelByStatus: Record<ProjectStatus, string> = {
    Approved: 'Approval message (optional)',
    Rejected: 'Reason for rejection',
    'Revision Required': 'What revisions are needed?',
    'Under Review': 'Review message (optional)',
    Pending: 'Message (optional)',
  };

  const placeholderByStatus: Record<ProjectStatus, string> = {
    Approved: 'Optional congratulations or next steps for the team...',
    Rejected: 'Enter the reason for rejection to send to the project team...',
    'Revision Required': 'Enter the revisions needed for this project...',
    'Under Review': 'Optional note on current review progress...',
    Pending: 'Enter optional message...',
  };

  const submitLabelByStatus: Record<ProjectStatus, string> = {
    Approved: 'Approve & send email',
    Rejected: 'Reject & send email',
    'Revision Required': 'Done',
    'Under Review': 'Confirm & send email',
    Pending: 'Update & send email',
  };

  const activePreview =
    planned.rolePreviews.find((rp) => rp.role === previewRole) ?? planned.rolePreviews[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (requiresNote && !note.trim()) {
      setError(
        targetStatus === 'Rejected'
          ? 'Please enter the reason for rejection before sending.'
          : 'Please enter what revisions are needed before clicking Done.',
      );
      return;
    }
    setSubmitting(true);
    const ok = await updateProjectStatus(project.id, targetStatus, note.trim() || undefined);
    setSubmitting(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-[var(--bx-accent)]" />
            {titleByStatus[targetStatus]}
          </DialogTitle>
          <DialogDescription>
            Updating <strong className="text-slate-900">{project.title}</strong> ({project.code}) to{' '}
            <strong className="text-slate-900">{targetStatus}</strong> and emailing all{' '}
            {recipients.length} project-associated recipients.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-xs font-semibold text-slate-800">
              Recipients ({recipients.length} associated with {project.code})
            </p>
            <div className="flex flex-wrap gap-1.5 text-xs text-slate-600">
              {recipients.map((r, idx) => (
                <span key={r.id}>
                  <strong className="font-medium text-slate-900">{r.name}</strong>{' '}
                  <span className="text-slate-500">({r.projectRoleLabel ?? r.role})</span>
                  {idx < recipients.length - 1 ? <span aria-hidden="true"> · </span> : null}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="decision-note" className="text-xs">
              {labelByStatus[targetStatus]}
              {requiresNote && <span className="ml-1 text-rose-600">*</span>}
            </Label>
            <Textarea
              id="decision-note"
              rows={3}
              placeholder={placeholderByStatus[targetStatus]}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                if (error) setError('');
              }}
            />
            {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
          </div>

          {activePreview && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Outgoing Email Preview ({activePreview.role} format)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Subject: <span className="font-medium text-slate-700">{emailContent.subject}</span>
                  </p>
                </div>
                {planned.rolePreviews.length > 1 && (
                  <Tabs value={activePreview.role} onValueChange={(v) => v && setPreviewRole(v)}>
                    <TabsList className="h-auto bg-white p-0.5">
                      {planned.rolePreviews.map((rp) => (
                        <TabsTrigger key={rp.role} value={rp.role} className="px-2 py-0.5 text-xs">
                          {rp.role} format
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                )}
              </div>
              <pre
                aria-label="Project decision email preview"
                className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 font-sans text-xs leading-relaxed text-slate-800"
              >
                {activePreview.formattedEmail}
              </pre>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              variant={targetStatus === 'Rejected' ? 'destructive' : 'default'}
              className="gap-1.5 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'Sending…' : submitLabelByStatus[targetStatus]}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
