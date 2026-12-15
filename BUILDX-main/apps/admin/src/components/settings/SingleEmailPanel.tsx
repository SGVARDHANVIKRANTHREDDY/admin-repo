'use client';

import React, { useMemo, useState } from 'react';
import { Search, Send, UserCheck, UserPlus, X } from 'lucide-react';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useBuildX } from '@/context/BuildXContext';
import {
  EmailAttachmentList,
  EmailAttachmentsBar,
} from '@/components/settings/EmailAttachmentsBar';
import { ProjectSearchPicker } from '@/components/settings/ProjectSearchPicker';
import {
  buildRoleFormattedDispatches,
  filterDirectoryRecipients,
  formatFormalEmailForRecipient,
  getAllDirectoryRecipients,
  getProjectAssociatedRecipients,
  validateBulkEmailInput,
  type DirectoryRecipient,
} from '@/lib/analytics';
import type { EmailAttachmentMeta } from '@/types/buildx';

type RoleFilter = 'All' | 'HOD' | 'Principal' | 'Student';

export function SingleEmailPanel({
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

  const directory = useMemo(() => getAllDirectoryRecipients(state), [state]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerRole, setPickerRole] = useState<RoleFilter>('All');
  const [pickerProjectId, setPickerProjectId] = useState<string>('all');
  const [localSubject, setLocalSubject] = useState('');
  const [localBody, setLocalBody] = useState('');
  const subject = controlledSubject ?? localSubject;
  const body = controlledBody ?? localBody;
  const setSubject = onSubjectChange ?? setLocalSubject;
  const setBody = onBodyChange ?? setLocalBody;
  const [attachments, setAttachments] = useState<EmailAttachmentMeta[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [previewRoleTab, setPreviewRoleTab] = useState<string>('Student');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmPreviewRole, setConfirmPreviewRole] = useState<string>('Student');
  const [sending, setSending] = useState(false);

  const selectedRecipients = useMemo(
    () => directory.filter((item) => selectedIds.includes(item.id)),
    [directory, selectedIds],
  );

  const projectAssociatedDirectory = useMemo(
    () =>
      pickerProjectId === 'all'
        ? directory
        : getProjectAssociatedRecipients(state, pickerProjectId),
    [directory, state, pickerProjectId],
  );

  const filteredDirectory = useMemo(
    () => filterDirectoryRecipients(projectAssociatedDirectory, pickerQuery, pickerRole),
    [projectAssociatedDirectory, pickerQuery, pickerRole],
  );

  const allVisibleSelected =
    filteredDirectory.length > 0 &&
    filteredDirectory.every((person) => selectedIds.includes(person.id));
  const someVisibleSelected =
    !allVisibleSelected && filteredDirectory.some((person) => selectedIds.includes(person.id));

  const toggleSelectAllVisible = () => {
    setErrors((prev) => ({ ...prev, recipients: '' }));
    const visibleIds = filteredDirectory.map((person) => person.id);
    if (visibleIds.length === 0) return;
    setSelectedIds((prev) => {
      if (allVisibleSelected) {
        const visibleSet = new Set(visibleIds);
        return prev.filter((id) => !visibleSet.has(id));
      }
      const next = new Set(prev);
      for (const id of visibleIds) next.add(id);
      return Array.from(next);
    });
  };

  const toggleRecipient = (id: string) => {
    setErrors((prev) => ({ ...prev, recipients: '' }));
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const removeRecipient = (id: string) => {
    setSelectedIds((prev) => prev.filter((item) => item !== id));
  };

  const plannedDispatch = useMemo(
    () =>
      buildRoleFormattedDispatches(selectedRecipients, {
        subject,
        body,
        senderName,
        platformName,
      }),
    [selectedRecipients, subject, body, senderName, platformName],
  );

  const availableRoles = useMemo(
    () => Array.from(new Set(selectedRecipients.map((r) => r.role))),
    [selectedRecipients],
  );

  const effectivePreviewRole = availableRoles.includes(previewRoleTab as DirectoryRecipient['role'])
    ? previewRoleTab
    : (availableRoles[0] ?? 'Student');

  const sampleRecipientForPreview = useMemo(
    () =>
      selectedRecipients.find((r) => r.role === effectivePreviewRole) ??
      selectedRecipients[0] ??
      null,
    [selectedRecipients, effectivePreviewRole],
  );

  const audienceSummary = useMemo(() => {
    if (selectedRecipients.length === 0) return 'No individual recipients';
    if (selectedRecipients.length === 1) {
      const r = selectedRecipients[0];
      return `${r.name} (${r.role}${r.departmentCode ? ` · ${r.departmentCode}` : ''})`;
    }
    return `Selected individuals (${selectedRecipients.length}): ${selectedRecipients
      .slice(0, 3)
      .map((r) => r.name)
      .join(', ')}${selectedRecipients.length > 3 ? ` +${selectedRecipients.length - 3} more` : ''}`;
  }, [selectedRecipients]);

  const handleRequestSend = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateBulkEmailInput({
      subject,
      body,
      recipientCount: selectedRecipients.length,
    });
    if (!validation.valid) {
      setErrors({
        ...validation.errors,
        recipients: validation.errors.recipients
          ? 'Select at least one person to send an email.'
          : '',
      });
      return;
    }
    setErrors({});
    setConfirmPreviewRole(plannedDispatch.rolePreviews[0]?.role ?? 'Student');
    setConfirmOpen(true);
  };

  const handleConfirmSend = async () => {
    setSending(true);
    const ok = await sendBulkEmail({
      subject,
      body,
      audienceSummary,
      recipients: selectedRecipients,
      attachments,
    });
    setSending(false);
    if (ok) {
      setConfirmOpen(false);
      setSubject('');
      setBody('');
      setAttachments([]);
      onDismissTemplate?.();
      setSelectedIds([]);
      setErrors({});
    }
  };

  return (
    <>
      <Card id="single-email" className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <UserCheck className="h-4 w-4 text-[var(--bx-accent)]" />
            Single &amp; Selected Recipients Email
          </CardTitle>
          <CardDescription className="text-xs">
            Search and select one student, department HOD, principal, or a small group to send a
            targeted formal email without emailing everyone.
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleRequestSend} noValidate>
          <CardContent className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-slate-700">Selected recipients</p>
                  <p className="text-[11px] text-slate-500">
                    Pick a single person or a selected few across Students, HODs, and Principals.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {selectedRecipients.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedIds([])}
                      className="text-xs text-slate-500"
                    >
                      Clear recipients
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPickerOpen(true)}
                    className="gap-1.5 bg-white text-xs"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Select recipients
                  </Button>
                </div>
              </div>

              {selectedRecipients.length > 0 ? (
                <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  {selectedRecipients.map((person) => (
                    <span
                      key={person.id}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800"
                    >
                      <span className="font-medium">{person.name}</span>
                      <span className="text-[11px] text-slate-500">({person.role})</span>
                      <button
                        type="button"
                        aria-label={`Remove ${person.name}`}
                        onClick={() => removeRecipient(person.id)}
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-4 py-3 text-xs text-slate-500">
                  No recipients selected yet. Click{' '}
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="font-medium text-[var(--bx-accent-soft-text)] underline underline-offset-2 cursor-pointer"
                  >
                    Select recipients
                  </button>{' '}
                  to choose specific Students, HODs, or Principals.
                </div>
              )}

              {errors.recipients && (
                <p className="text-xs font-medium text-rose-600">{errors.recipients}</p>
              )}
            </div>

            <div className="space-y-4 border-t border-slate-100 pt-4">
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
                <Label htmlFor="single-subject" className="text-xs">
                  Subject
                </Label>
                <Input
                  id="single-subject"
                  type="text"
                  placeholder="Enter subject"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    setErrors((prev) => ({ ...prev, subject: '' }));
                  }}
                />
                {errors.subject && <p className="text-xs text-rose-600">{errors.subject}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="single-body" className="text-xs">
                  Message body
                </Label>
                <Textarea
                  id="single-body"
                  rows={5}
                  placeholder="Enter message"
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    setErrors((prev) => ({ ...prev, body: '' }));
                  }}
                />
                {errors.body && <p className="text-xs text-rose-600">{errors.body}</p>}
              </div>

              <EmailAttachmentsBar
                attachments={attachments}
                onChange={setAttachments}
                inputId="single-attachments-input"
                disabled={sending}
              />

              {sampleRecipientForPreview && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        Formatted Email Preview
                      </p>
                      <p className="text-[11px] text-slate-500">
                        To{' '}
                        <span className="font-medium text-slate-700">
                          {sampleRecipientForPreview.name}
                        </span>{' '}
                        &lt;<span className="font-mono">{sampleRecipientForPreview.email}</span>&gt;
                      </p>
                    </div>
                    {availableRoles.length > 1 && (
                      <Tabs
                        value={effectivePreviewRole}
                        onValueChange={(v) => v && setPreviewRoleTab(v)}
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
                    aria-label="Single email formatted preview"
                    className="mt-3 whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3.5 font-sans text-xs leading-relaxed text-slate-800"
                  >
                    {formatFormalEmailForRecipient(sampleRecipientForPreview, {
                      subject,
                      body,
                      senderName,
                      platformName,
                    })}
                  </pre>
                </div>
              )}
            </div>
          </CardContent>

          <CardFooter className="flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="text-[11px] text-slate-500">
              From <span className="font-medium text-slate-700">{senderName}</span> &lt;
              <span className="font-mono">{senderEmail}</span>&gt; via{' '}
              <span className="font-mono">{smtpHost}</span>
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSubject('');
                  setBody('');
                  setAttachments([]);
                  onDismissTemplate?.();
                  setSelectedIds([]);
                  setErrors({});
                }}
                className="bg-white text-xs"
              >
                Clear
              </Button>
              <Button type="submit" className="gap-1.5 text-xs">
                <Send className="h-3.5 w-3.5" />
                Send email
              </Button>
            </div>
          </CardFooter>
        </form>
      </Card>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Select Recipients</DialogTitle>
            <DialogDescription>
              Search by name, email, or department, or filter by project to view everyone who
              created, contributed to, or supervises that project.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <Input
                  type="search"
                  aria-label="Search directory"
                  placeholder="Search student, HOD, principal, department, or email..."
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  className="pl-8"
                />
              </div>
              <div role="group" aria-label="Filter by role" className="flex flex-wrap gap-1.5">
                {(['All', 'HOD', 'Principal', 'Student'] as const).map((role) => (
                  <Button
                    key={role}
                    type="button"
                    size="sm"
                    variant={pickerRole === role ? 'default' : 'outline'}
                    onClick={() => setPickerRole(role)}
                    className="h-8 px-2.5 text-xs"
                  >
                    {role === 'All' ? 'All' : `${role}s`}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Label htmlFor="picker-project" className="shrink-0 text-xs text-slate-600">
                  Project
                </Label>
                <ProjectSearchPicker
                  id="picker-project"
                  ariaLabel="Filter by project"
                  projects={state.projects}
                  value={pickerProjectId}
                  onChange={setPickerProjectId}
                  allLabel="All projects (Full directory)"
                />
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {pickerProjectId !== 'all' && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setPickerProjectId('all')}
                    className="h-8 px-2 text-xs text-slate-600"
                  >
                    Reset project
                  </Button>
                )}
                <Button
                  type="button"
                  variant={allVisibleSelected ? 'secondary' : 'outline'}
                  size="sm"
                  disabled={filteredDirectory.length === 0}
                  onClick={toggleSelectAllVisible}
                  className="h-8 bg-white px-2.5 text-xs"
                >
                  {allVisibleSelected
                    ? `Deselect all (${filteredDirectory.length})`
                    : `Select all (${filteredDirectory.length})`}
                </Button>
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80">
                    <TableHead className="w-10 text-xs">
                      <Checkbox
                        checked={allVisibleSelected}
                        indeterminate={someVisibleSelected}
                        onCheckedChange={toggleSelectAllVisible}
                        disabled={filteredDirectory.length === 0}
                        aria-label="Select all visible recipients"
                      />
                    </TableHead>
                    <TableHead className="text-xs">Person</TableHead>
                    <TableHead className="text-xs">
                      {pickerProjectId !== 'all' ? 'Project Role' : 'Role'}
                    </TableHead>
                    <TableHead className="text-xs">Department / College</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDirectory.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-6 text-center text-xs text-slate-500">
                        No matching people found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredDirectory.map((person) => {
                      const checked = selectedIds.includes(person.id);
                      return (
                        <TableRow
                          key={person.id}
                          onClick={() => toggleRecipient(person.id)}
                          className={`cursor-pointer ${
                            checked ? 'bg-[var(--bx-accent-soft)]' : 'hover:bg-slate-50'
                          }`}
                        >
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() => toggleRecipient(person.id)}
                              aria-label={`Select ${person.name}`}
                            />
                          </TableCell>
                          <TableCell className="text-xs">
                            <div className="font-medium text-slate-900">{person.name}</div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {person.email}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-slate-700">
                            <div>{person.role}</div>
                            {person.projectRoleLabel && (
                              <span className="mt-0.5 inline-block rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                                {person.projectRoleLabel}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="max-w-[210px] truncate text-xs text-slate-600">
                            {person.unitLabel}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          <DialogFooter className="items-center justify-between sm:justify-between">
            <span className="text-xs text-slate-500 tabular-nums">
              {selectedIds.length} selected
            </span>
            <div className="flex items-center gap-2">
              {selectedIds.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setSelectedIds([])}
                  className="text-xs"
                >
                  Clear selection
                </Button>
              )}
              <Button type="button" onClick={() => setPickerOpen(false)} className="text-xs">
                Done ({selectedIds.length})
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Confirm email dispatch</DialogTitle>
            <DialogDescription>
              Sending a personalized formal email to{' '}
              <strong className="text-slate-900">{selectedRecipients.length}</strong>{' '}
              {selectedRecipients.length === 1 ? 'recipient' : 'recipients'} via{' '}
              <span className="font-mono">{smtpHost}</span>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
              <div>
                <span className="font-medium text-slate-500">Recipients: </span>
                <span className="text-slate-900">
                  {selectedRecipients.map((r) => `${r.name} (${r.email})`).join(', ')}
                </span>
              </div>
              <div>
                <span className="font-medium text-slate-500">Subject: </span>
                <span className="font-medium text-slate-900">
                  {subject.trim() || 'Enter subject'}
                </span>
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
                  <p className="text-xs font-semibold text-slate-900">Formal Email Preview</p>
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
                    <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 font-sans text-xs leading-relaxed text-slate-800">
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
    </>
  );
}
