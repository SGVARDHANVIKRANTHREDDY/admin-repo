'use client';

import React, { useMemo, useState } from 'react';
import { Eye, Mail, Send, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/controls';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  EmailAttachmentList,
  EmailAttachmentsBar,
} from '@/components/settings/EmailAttachmentsBar';
import { ProjectSearchPicker } from '@/components/settings/ProjectSearchPicker';
import { useBuildX } from '@/context/BuildXContext';
import {
  type BulkEmailRecipient,
  buildRoleFormattedDispatches,
  formatFormalEmailForRecipient,
  resolveBulkEmailRecipients,
  validateBulkEmailInput,
} from '@/lib/analytics';
import type { EmailAttachmentMeta, EmailCampaignLog } from '@/types/buildx';

export function BulkEmailPanel({
  senderName,
  senderEmail,
  smtpHost,
  subject: controlledSubject,
  body: controlledBody,
  onSubjectChange,
  onBodyChange,
  appliedTemplateTitle,
  onDismissTemplate,
}: {
  senderName: string;
  senderEmail: string;
  smtpHost: string;
  subject?: string;
  body?: string;
  onSubjectChange?: (value: string) => void;
  onBodyChange?: (value: string) => void;
  appliedTemplateTitle?: string | null;
  onDismissTemplate?: () => void;
}) {
  const { state, sendBulkEmail } = useBuildX();
  const platformName = state.settings.general.platformName;

  const [includeStudents, setIncludeStudents] = useState(true);
  const [includeHods, setIncludeHods] = useState(true);
  const [includePrincipals, setIncludePrincipals] = useState(false);
  const [accountStatus, setAccountStatus] = useState<'Active' | 'All'>('Active');
  const [departmentCode, setDepartmentCode] = useState<string>('all');
  const [projectId, setProjectId] = useState<string>('all');
  const [customEmailsRaw, setCustomEmailsRaw] = useState('');

  const [localSubject, setLocalSubject] = useState('');
  const [localBody, setLocalBody] = useState('');
  const subject = controlledSubject ?? localSubject;
  const body = controlledBody ?? localBody;
  const setSubject = onSubjectChange ?? setLocalSubject;
  const setBody = onBodyChange ?? setLocalBody;
  const [attachments, setAttachments] = useState<EmailAttachmentMeta[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [previewRole, setPreviewRole] = useState<BulkEmailRecipient['role']>('Student');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmPreviewRole, setConfirmPreviewRole] = useState<string>('Student');
  const [sending, setSending] = useState(false);
  const [inspectedLog, setInspectedLog] = useState<EmailCampaignLog | null>(null);

  const resolution = useMemo(
    () =>
      resolveBulkEmailRecipients(state, {
        includeStudents,
        includeHods,
        includePrincipals,
        accountStatus,
        departmentCode,
        projectId,
        customEmailsRaw,
      }),
    [
      state,
      includeStudents,
      includeHods,
      includePrincipals,
      accountStatus,
      departmentCode,
      projectId,
      customEmailsRaw,
    ],
  );

  const availableRoles = useMemo(
    () => Array.from(new Set(resolution.recipients.map((r) => r.role))),
    [resolution.recipients],
  );

  const effectivePreviewRole: BulkEmailRecipient['role'] = availableRoles.includes(previewRole)
    ? previewRole
    : (availableRoles[0] ?? 'Student');

  const sampleRecipient = useMemo<BulkEmailRecipient>(() => {
    const matched = resolution.recipients.find((r) => r.role === effectivePreviewRole);
    if (matched) return matched;
    return {
      name: 'Recipient Name',
      email: 'recipient@buildx.edu',
      role: effectivePreviewRole,
      departmentCode: departmentCode !== 'all' ? departmentCode : 'CSE',
      institution: platformName,
    };
  }, [resolution.recipients, effectivePreviewRole, departmentCode, platformName]);

  const plannedDispatch = useMemo(
    () =>
      buildRoleFormattedDispatches(resolution.recipients, {
        subject,
        body,
        senderName,
        platformName,
      }),
    [resolution.recipients, subject, body, senderName, platformName],
  );

  const audienceSummary = useMemo(() => {
    const parts: string[] = [];
    if (resolution.counts.students > 0) parts.push(`${resolution.counts.students} Students`);
    if (resolution.counts.hods > 0) parts.push(`${resolution.counts.hods} HODs`);
    if (resolution.counts.principals > 0) parts.push(`${resolution.counts.principals} Principals`);
    if (resolution.counts.custom > 0) parts.push(`${resolution.counts.custom} Custom`);

    const scopeParts: string[] = [];
    if (departmentCode !== 'all') scopeParts.push(departmentCode);
    if (projectId !== 'all') {
      const proj = state.projects.find((p) => p.id === projectId);
      if (proj) scopeParts.push(proj.code);
    }
    if (accountStatus === 'Active') scopeParts.push('Active');

    const groupText = parts.length > 0 ? parts.join(' + ') : '0 recipients';
    return scopeParts.length > 0 ? `${groupText} (${scopeParts.join(' · ')})` : groupText;
  }, [resolution.counts, departmentCode, projectId, accountStatus, state.projects]);

  const handleRequestSend = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateBulkEmailInput({
      subject,
      body,
      recipientCount: resolution.recipients.length,
      invalidEmails: resolution.invalidEmails,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    setConfirmPreviewRole(plannedDispatch.rolePreviews[0]?.role ?? effectivePreviewRole);
    setConfirmOpen(true);
  };

  const handleConfirmSend = async () => {
    setSending(true);
    const ok = await sendBulkEmail({
      subject,
      body,
      audienceSummary,
      recipients: resolution.recipients,
      invalidEmails: resolution.invalidEmails,
      attachments,
    });
    setSending(false);
    if (ok) {
      setConfirmOpen(false);
      setSubject('');
      setBody('');
      setAttachments([]);
      onDismissTemplate?.();
      setCustomEmailsRaw('');
      setErrors({});
    }
  };

  return (
    <>
      <Card id="bulk-email" className="shadow-none">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Users className="h-4 w-4 text-[var(--bx-accent)]" />
                Bulk Email Broadcast
              </CardTitle>
              <CardDescription className="text-xs">
                Send role-formatted formal announcements across Students, Department HODs, and
                Principals filtered by department, project team, or account status.
              </CardDescription>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--bx-accent-border)] bg-[var(--bx-accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--bx-accent-soft-text)] tabular-nums">
              <Mail className="h-3.5 w-3.5" />
              {resolution.recipients.length} recipient{resolution.recipients.length === 1 ? '' : 's'}
            </span>
          </div>
        </CardHeader>

        <form onSubmit={handleRequestSend} noValidate>
          <CardContent className="space-y-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-900">1. Select recipient groups</p>
                <p className="text-[11px] text-slate-500">
                  Combine institutional roles or scope down to a single department or project team.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                  <span className="flex items-center gap-2.5">
                    <Checkbox
                      checked={includeStudents}
                      onCheckedChange={(v) => {
                        setIncludeStudents(v);
                        setErrors((prev) => ({ ...prev, recipients: '' }));
                      }}
                      aria-label="Include Students"
                    />
                    <span className="font-medium text-slate-900">Students</span>
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                    {resolution.counts.students}
                  </span>
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                  <span className="flex items-center gap-2.5">
                    <Checkbox
                      checked={includeHods}
                      onCheckedChange={(v) => {
                        setIncludeHods(v);
                        setErrors((prev) => ({ ...prev, recipients: '' }));
                      }}
                      aria-label="Include HODs"
                    />
                    <span className="font-medium text-slate-900">Department HODs</span>
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                    {resolution.counts.hods}
                  </span>
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                  <span className="flex items-center gap-2.5">
                    <Checkbox
                      checked={includePrincipals}
                      onCheckedChange={(v) => {
                        setIncludePrincipals(v);
                        setErrors((prev) => ({ ...prev, recipients: '' }));
                      }}
                      aria-label="Include Principals"
                    />
                    <span className="font-medium text-slate-900">Principals</span>
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                    {resolution.counts.principals}
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="bulk-dept" className="text-xs">
                    Department filter
                  </Label>
                  <Select
                    value={departmentCode}
                    onValueChange={(v) => v && setDepartmentCode(v)}
                  >
                    <SelectTrigger id="bulk-dept" className="w-full bg-white text-xs">
                      <SelectValue>
                        {departmentCode === 'all'
                          ? 'All departments'
                          : state.departments.find((d) => d.code === departmentCode)?.name ??
                            departmentCode}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All departments</SelectItem>
                      {state.departments.map((d) => (
                        <SelectItem key={d.id} value={d.code}>
                          {d.code} — {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bulk-status" className="text-xs">
                    Account status
                  </Label>
                  <Select
                    value={accountStatus}
                    onValueChange={(v) => v && setAccountStatus(v as 'Active' | 'All')}
                  >
                    <SelectTrigger id="bulk-status" className="w-full bg-white text-xs">
                      <SelectValue>
                        {accountStatus === 'Active' ? 'Active accounts only' : 'All account statuses'}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Active">Active accounts only</SelectItem>
                      <SelectItem value="All">All account statuses</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bulk-project" className="text-xs">
                    Project scope
                  </Label>
                  <ProjectSearchPicker
                    id="bulk-project"
                    ariaLabel="Scope bulk email by project"
                    projects={state.projects}
                    value={projectId}
                    onChange={setProjectId}
                    allLabel="All projects (Campus-wide)"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bulk-custom-emails" className="text-xs">
                  Additional custom emails (optional)
                </Label>
                <Input
                  id="bulk-custom-emails"
                  type="text"
                  value={customEmailsRaw}
                  onChange={(e) => {
                    setCustomEmailsRaw(e.target.value);
                    if (errors.customEmails || errors.recipients) {
                      setErrors((prev) => ({ ...prev, customEmails: '', recipients: '' }));
                    }
                  }}
                  placeholder="Optional extra addresses separated by commas, e.g. dean@campus.edu, board@trust.org"
                  className="bg-white font-mono text-xs"
                  aria-invalid={Boolean(errors.customEmails)}
                />
                {errors.customEmails && (
                  <p className="text-xs text-rose-600">{errors.customEmails}</p>
                )}
              </div>

              {errors.recipients && (
                <p className="text-xs font-medium text-rose-600">{errors.recipients}</p>
              )}
            </div>

            <div className="space-y-4">
              {appliedTemplateTitle && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--bx-accent-border)] bg-[var(--bx-surface-tint)] px-3 py-2 text-xs">
                  <span className="text-slate-700">
                    Loaded from template:{' '}
                    <strong className="font-semibold text-[var(--bx-accent-soft-text)]">
                      {appliedTemplateTitle}
                    </strong>
                  </span>
                  {onDismissTemplate && (
                    <button
                      type="button"
                      aria-label="Dismiss loaded template notice"
                      onClick={onDismissTemplate}
                      className="rounded p-0.5 text-slate-500 hover:bg-white hover:text-slate-800 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="bulk-subject" className="text-xs">
                  Email subject
                </Label>
                <Input
                  id="bulk-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    if (errors.subject) setErrors((prev) => ({ ...prev, subject: '' }));
                  }}
                  placeholder="e.g. Semester Capstone Review & Demo Day Schedule"
                  aria-invalid={Boolean(errors.subject)}
                />
                {errors.subject && <p className="text-xs text-rose-600">{errors.subject}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bulk-body" className="text-xs">
                  Message content
                </Label>
                <Textarea
                  id="bulk-body"
                  rows={5}
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    if (errors.body) setErrors((prev) => ({ ...prev, body: '' }));
                  }}
                  placeholder="Write your announcement. BuildX automatically formats greetings for Students, HODs, and Principals..."
                  aria-invalid={Boolean(errors.body)}
                />
                {errors.body && <p className="text-xs text-rose-600">{errors.body}</p>}
              </div>

              <EmailAttachmentsBar
                attachments={attachments}
                onChange={setAttachments}
                inputId="bulk-attachments-input"
                disabled={sending}
              />

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Role-Formatted Dispatch Preview
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Sample output for{' '}
                      <span className="font-medium text-slate-700">{sampleRecipient.name}</span>{' '}
                      &lt;<span className="font-mono">{sampleRecipient.email}</span>&gt;
                    </p>
                  </div>
                  {availableRoles.length > 0 && (
                    <Tabs
                      value={effectivePreviewRole}
                      onValueChange={(v) => v && setPreviewRole(v as BulkEmailRecipient['role'])}
                    >
                      <TabsList className="h-auto bg-white p-0.5">
                        {availableRoles.map((r) => (
                          <TabsTrigger key={r} value={r} className="px-2.5 py-1 text-xs">
                            {r} format
                          </TabsTrigger>
                        ))}
                      </TabsList>
                    </Tabs>
                  )}
                </div>
                <pre
                  aria-label="Bulk email formatted preview"
                  className="mt-3 whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3.5 font-sans text-xs leading-relaxed text-slate-800"
                >
                  {formatFormalEmailForRecipient(sampleRecipient, {
                    subject,
                    body,
                    senderName,
                    platformName,
                  })}
                </pre>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex-wrap justify-between gap-2 pt-2">
            <p className="text-xs text-slate-500">
              From{' '}
              <span className="font-medium text-slate-700">
                {senderName} &lt;{senderEmail}&gt;
              </span>{' '}
              via <span className="font-mono text-slate-700">{smtpHost}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSubject('');
                  setBody('');
                  setAttachments([]);
                  onDismissTemplate?.();
                  setCustomEmailsRaw('');
                  setErrors({});
                }}
                className="bg-white text-xs"
              >
                Clear
              </Button>
              <Button type="submit" disabled={sending} className="gap-1.5 text-xs">
                <Send className="h-3.5 w-3.5" />
                Send bulk email
                {resolution.recipients.length > 0 ? ` (${resolution.recipients.length})` : ''}
              </Button>
            </div>
          </CardFooter>
        </form>
      </Card>

      <Card className="overflow-hidden py-0 shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Campaigns</h2>
            <p className="text-xs text-slate-500">
              Institutional and external email dispatches logged by BuildX.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {state.emailLogs.length} campaigns
          </span>
        </div>
        <Table className="text-xs">
          <TableHeader>
            <TableRow className="bg-slate-50/70 text-xs font-semibold text-slate-600 hover:bg-slate-50/70">
              <TableHead className="px-4">Subject</TableHead>
              <TableHead className="px-4">Audience</TableHead>
              <TableHead className="px-4">Recipients</TableHead>
              <TableHead className="px-4">Sent</TableHead>
              <TableHead className="px-4">Status</TableHead>
              <TableHead className="px-4 text-right">Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.emailLogs.slice(0, 10).map((log) => (
              <TableRow key={log.id}>
                <TableCell className="px-4 py-3 font-medium text-slate-900">
                  {log.subject}
                </TableCell>
                <TableCell className="px-4 py-3 text-slate-600">{log.audienceSummary}</TableCell>
                <TableCell className="px-4 py-3 font-medium text-slate-900 tabular-nums">
                  {log.recipientCount}
                </TableCell>
                <TableCell className="px-4 py-3 font-mono text-slate-500 tabular-nums">
                  {log.sentAt}
                </TableCell>
                <TableCell className="px-4 py-3">
                  <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    {log.status}
                  </span>
                </TableCell>
                <TableCell className="px-4 py-3 text-right">
                  {log.rolePreviews && log.rolePreviews.length > 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setInspectedLog(log)}
                      className="gap-1 text-xs text-[var(--bx-accent-soft-text)]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Button>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Confirm bulk email dispatch</DialogTitle>
            <DialogDescription>
              This broadcast will send tailored formal messages to{' '}
              <strong className="text-slate-900">{resolution.recipients.length}</strong> recipient
              {resolution.recipients.length === 1 ? '' : 's'}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-xs">
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div>
                <span className="font-medium text-slate-500">Audience: </span>
                <span className="font-semibold text-slate-900">{audienceSummary}</span>
              </div>
              <div>
                <span className="font-medium text-slate-500">Subject: </span>
                <span className="font-medium text-slate-900">{subject.trim()}</span>
              </div>
              <div>
                <span className="font-medium text-slate-500">Sender: </span>
                <span className="font-mono text-slate-700">{senderEmail}</span>
              </div>
            </div>

            <EmailAttachmentList attachments={attachments} allowDownload={false} />

            {plannedDispatch.rolePreviews.length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">Role Preview</p>
                  {plannedDispatch.rolePreviews.length > 1 && (
                    <Tabs
                      value={confirmPreviewRole}
                      onValueChange={(v) => v && setConfirmPreviewRole(v)}
                    >
                      <TabsList className="h-auto bg-slate-100 p-0.5">
                        {plannedDispatch.rolePreviews.map((rp) => (
                          <TabsTrigger
                            key={rp.role}
                            value={rp.role}
                            className="px-2.5 py-1 text-xs"
                          >
                            {rp.role}
                          </TabsTrigger>
                        ))}
                      </TabsList>
                    </Tabs>
                  )}
                </div>
                {(() => {
                  const activeSample =
                    plannedDispatch.rolePreviews.find((rp) => rp.role === confirmPreviewRole) ??
                    plannedDispatch.rolePreviews[0];
                  return (
                    <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 font-sans text-xs leading-relaxed text-slate-800">
                      {activeSample.formattedEmail}
                    </pre>
                  );
                })()}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={sending} onClick={handleConfirmSend} className="gap-1.5">
              <Send className="h-3.5 w-3.5" />
              {sending ? 'Sending…' : 'Confirm & send'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(inspectedLog)} onOpenChange={(open) => !open && setInspectedLog(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{inspectedLog?.subject}</DialogTitle>
            <DialogDescription>
              Dispatched to {inspectedLog?.recipientCount} recipient(s) on {inspectedLog?.sentAt}.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
            <EmailAttachmentList attachments={inspectedLog?.attachments} />
            {inspectedLog?.rolePreviews?.map((rp) => (
              <div
                key={`${rp.role}-${rp.recipientEmail}`}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <p className="text-xs font-semibold text-slate-900">
                  {rp.role} format{' '}
                  <span className="font-mono text-[11px] font-normal text-slate-500">
                    ({rp.recipientEmail})
                  </span>
                </p>
                <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 font-sans text-xs leading-relaxed text-slate-800">
                  {rp.formattedEmail}
                </pre>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setInspectedLog(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
