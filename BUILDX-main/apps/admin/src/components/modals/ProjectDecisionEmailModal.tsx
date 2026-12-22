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
import { Input, Label, Textarea } from '@/components/ui/input-primitives';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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

function applyProjectTemplateVariables(
  text: string,
  vars: Record<string, string>,
): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
    const normalized = key.toLowerCase();
    return vars[normalized] ?? `{{${key}}}`;
  });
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
  const templates = useMemo(() => state.emailTemplates ?? [], [state.emailTemplates]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('default');
  const [note, setNote] = useState('');
  const [customSubject, setCustomSubject] = useState('');
  const [customBody, setCustomBody] = useState('');
  const [hasEditedEmail, setHasEditedEmail] = useState(false);
  const [error, setError] = useState('');
  const [previewRole, setPreviewRole] = useState<string>('Student');
  const [submitting, setSubmitting] = useState(false);

  const requiresNote = targetStatus === 'Revision Required' || targetStatus === 'Rejected';

  const recipients = useMemo(
    () => getProjectAssociatedRecipients(state, project.id),
    [state, project.id],
  );

  const defaultEmailContent = useMemo(
    () =>
      buildProjectDecisionEmail({
        projectTitle: project.title,
        projectCode: project.code,
        status: targetStatus,
        note,
      }),
    [project.title, project.code, targetStatus, note],
  );

  const templateVars = useMemo(
    () => ({
      student_name: project.studentName,
      name: project.studentName,
      student_id: project.studentId,
      project_title: project.title,
      project_code: project.code,
      department: project.departmentCode,
      category: project.category,
      status: targetStatus,
      reason: note.trim() || '—',
      note: note.trim() || '—',
      reviewer_name: state.currentUser?.name || state.settings.email.senderName,
      platform_name: state.settings.general.platformName,
    }),
    [project, targetStatus, note, state.currentUser?.name, state.settings.email.senderName, state.settings.general.platformName],
  );

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? null,
    [templates, selectedTemplateId],
  );

  const resolvedSubject = useMemo(() => {
    if (hasEditedEmail && customSubject.trim()) return customSubject;
    if (selectedTemplate) {
      return applyProjectTemplateVariables(selectedTemplate.subject, templateVars);
    }
    return defaultEmailContent.subject;
  }, [hasEditedEmail, customSubject, selectedTemplate, templateVars, defaultEmailContent.subject]);

  const resolvedBody = useMemo(() => {
    if (hasEditedEmail && customBody.trim()) return customBody;
    if (selectedTemplate) {
      return applyProjectTemplateVariables(selectedTemplate.body, templateVars);
    }
    return defaultEmailContent.body;
  }, [hasEditedEmail, customBody, selectedTemplate, templateVars, defaultEmailContent.body]);

  const handleTemplateChange = (nextId: string) => {
    setSelectedTemplateId(nextId);
    setHasEditedEmail(false);
    if (nextId === 'default') {
      setCustomSubject(defaultEmailContent.subject);
      setCustomBody(defaultEmailContent.body);
    } else {
      const tpl = templates.find((t) => t.id === nextId);
      if (tpl) {
        setCustomSubject(applyProjectTemplateVariables(tpl.subject, templateVars));
        setCustomBody(applyProjectTemplateVariables(tpl.body, templateVars));
      }
    }
  };

  const planned = useMemo(
    () =>
      buildRoleFormattedDispatches(recipients, {
        subject: resolvedSubject,
        body: resolvedBody,
        senderName: state.settings.email.senderName,
        platformName: state.settings.general.platformName,
      }),
    [recipients, resolvedSubject, resolvedBody, state.settings.email.senderName, state.settings.general.platformName],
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
    const ok = await updateProjectStatus(
      project.id,
      targetStatus,
      note.trim() || undefined,
      {
        subject: resolvedSubject,
        body: resolvedBody,
        templateId: selectedTemplateId !== 'default' ? selectedTemplateId : undefined,
      },
    );
    setSubmitting(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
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

          <div className="space-y-3 rounded-xl border border-blue-200/80 bg-[#f8faff] p-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="decision-email-template" className="text-xs font-semibold text-slate-900">
                Choose Email Template (from Email Management → Templates)
              </Label>
              <Select
                value={selectedTemplateId}
                onValueChange={(v) => v && handleTemplateChange(v)}
              >
                <SelectTrigger id="decision-email-template" className="w-full bg-white text-xs">
                  <SelectValue>
                    {selectedTemplate
                      ? `${selectedTemplate.title} (${selectedTemplate.category})`
                      : 'Default BuildX Decision Template'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Default BuildX Decision Template</SelectItem>
                  {templates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.title} · {t.category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {templates.length === 0 && (
                <p className="text-[11px] text-slate-500">
                  No custom templates created yet. Create templates under Email Management → Templates to select them here.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="decision-email-subject" className="text-xs">
                Email Subject
              </Label>
              <Input
                id="decision-email-subject"
                value={hasEditedEmail ? customSubject : resolvedSubject}
                onChange={(e) => {
                  setHasEditedEmail(true);
                  if (!customBody) setCustomBody(resolvedBody);
                  setCustomSubject(e.target.value);
                }}
                className="bg-white text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="decision-email-body" className="text-xs">
                Email Body (editable before sending)
              </Label>
              <Textarea
                id="decision-email-body"
                rows={4}
                value={hasEditedEmail ? customBody : resolvedBody}
                onChange={(e) => {
                  setHasEditedEmail(true);
                  if (!customSubject) setCustomSubject(resolvedSubject);
                  setCustomBody(e.target.value);
                }}
                className="bg-white text-xs"
              />
            </div>
          </div>

          {activePreview && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Outgoing Email Preview ({activePreview.role} format)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Subject: <span className="font-medium text-slate-700">{resolvedSubject}</span>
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
