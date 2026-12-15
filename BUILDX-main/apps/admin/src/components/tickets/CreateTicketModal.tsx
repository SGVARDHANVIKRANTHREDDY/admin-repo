'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Paperclip, Plus, Trash2 } from 'lucide-react';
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
import { useBuildX } from '@/context/BuildXContext';
import { formatAttachmentSize } from '@/lib/analytics';
import {
  mapTeamRequestTypeToCategory,
  STUDENT_SUPPORT_CATEGORIES,
  TEAM_REQUEST_TYPES,
  TICKET_PRIORITIES,
  TICKET_SOURCES,
} from '@/lib/tickets-helpers';
import type {
  EmailAttachmentMeta,
  TeamRequestType,
  TicketCategory,
  TicketPriority,
  TicketRecord,
  TicketSource,
  TicketType,
  UserAccount,
} from '@/types/buildx';

export function CreateTicketModal({
  open,
  onOpenChange,
  defaultType = 'Student Support',
  assignees = [],
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultType?: Exclude<TicketType, 'Project Review'>;
  assignees?: UserAccount[];
  onCreated: (ticket: TicketRecord) => void;
}) {
  if (!open) return null;

  return (
    <CreateTicketModalInner
      key={defaultType}
      onOpenChange={onOpenChange}
      defaultType={defaultType}
      assignees={assignees}
      onCreated={onCreated}
    />
  );
}

function CreateTicketModalInner({
  onOpenChange,
  defaultType,
  assignees,
  onCreated,
}: {
  onOpenChange: (open: boolean) => void;
  defaultType: Exclude<TicketType, 'Project Review'>;
  assignees: UserAccount[];
  onCreated: (ticket: TicketRecord) => void;
}) {
  const { state, showToast } = useBuildX();
  const currentUser = state.currentUser;
  const isStudent = currentUser?.role === 'student';
  const isSuperAdmin = currentUser?.role === 'super_admin';

  const [ticketType, setTicketType] = useState<'Student Support' | 'Team Request'>(defaultType);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TicketCategory>('Technical Problems');
  const [priority, setPriority] = useState<TicketPriority>('Normal');
  const [source, setSource] = useState<TicketSource>(
    isStudent ? 'Student Portal' : defaultType === 'Team Request' ? 'Team Request' : 'Admin Created',
  );
  const [departmentCode, setDepartmentCode] = useState<string>(
    currentUser?.departmentCode || state.departments[0]?.code || 'CSE',
  );
  const [requesterId, setRequesterId] = useState<string>('custom');
  const [requesterName, setRequesterName] = useState(
    isStudent ? currentUser?.name ?? '' : '',
  );
  const [requesterEmail, setRequesterEmail] = useState(
    isStudent ? currentUser?.email ?? '' : '',
  );
  const [studentId, setStudentId] = useState(
    isStudent ? currentUser?.studentId ?? '' : '',
  );
  const [contactInfo, setContactInfo] = useState('');
  const [projectId, setProjectId] = useState<string>('none');
  const [assignedAdminId, setAssignedAdminId] = useState<string>('unassigned');

  // Team Request fields
  const [teamRequestType, setTeamRequestType] = useState<TeamRequestType>('Add Member');
  const [targetMemberName, setTargetMemberName] = useState('');
  const [targetMemberStudentId, setTargetMemberStudentId] = useState('');
  const [targetMemberEmail, setTargetMemberEmail] = useState('');
  const [targetMemberRole, setTargetMemberRole] = useState('');

  // Attachments
  const [attachments, setAttachments] = useState<EmailAttachmentMeta[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectableProjects = useMemo(() => {
    return state.projects;
  }, [state.projects]);

  const handleSelectStudentFromDirectory = (stuId: string) => {
    setRequesterId(stuId);
    if (stuId === 'custom') return;
    const found = state.students.find((s) => s.id === stuId);
    if (found) {
      setRequesterName(found.name);
      setRequesterEmail(found.email);
      setStudentId(found.studentId);
      setDepartmentCode(found.departmentCode);
      setContactInfo(found.phone ?? '');
    }
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const formData = new FormData();
      for (const file of Array.from(files)) {
        formData.append('files', file);
      }
      const res = await fetch('/api/tickets/attachments', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as {
        attachments?: EmailAttachmentMeta[];
        error?: string;
      };
      if (!res.ok || !data.attachments) {
        showToast(data.error ?? 'Failed to upload attachment.', 'error');
        return;
      }
      setAttachments((prev) => [...prev, ...data.attachments!]);
      showToast(`Attached ${data.attachments.length} file(s).`);
    } catch {
      showToast('Network error uploading attachment.', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const resolvedCategory =
      ticketType === 'Team Request'
        ? mapTeamRequestTypeToCategory(teamRequestType)
        : category;

    setSubmitting(true);
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          ticketType,
          category: resolvedCategory,
          priority,
          source: ticketType === 'Team Request' && isStudent ? 'Team Request' : source,
          requesterId: requesterId !== 'custom' ? `usr-${requesterId}` : undefined,
          requesterName,
          requesterEmail,
          studentId: studentId || undefined,
          departmentCode,
          contactInfo: contactInfo || undefined,
          projectId: projectId !== 'none' ? projectId : undefined,
          assignedAdminId:
            isSuperAdmin && assignedAdminId !== 'unassigned'
              ? assignedAdminId
              : undefined,
          teamDetails:
            ticketType === 'Team Request'
              ? {
                  requestType: teamRequestType,
                  targetMemberName: targetMemberName.trim() || undefined,
                  targetMemberStudentId: targetMemberStudentId.trim() || undefined,
                  targetMemberEmail: targetMemberEmail.trim() || undefined,
                  targetMemberRole: targetMemberRole.trim() || undefined,
                  requestedChanges: description.trim(),
                }
              : undefined,
          attachments,
        }),
      });
      const data = (await res.json()) as {
        ticket?: TicketRecord;
        error?: string;
        errors?: Record<string, string>;
      };
      if (!res.ok || !data.ticket) {
        if (data.errors) setErrors(data.errors);
        showToast(data.error ?? 'Failed to create ticket.', 'error');
        return;
      }
      showToast(`Ticket ${data.ticket.ticketNumber} created.`);
      setTitle('');
      setDescription('');
      setAttachments([]);
      setTargetMemberName('');
      setTargetMemberStudentId('');
      setTargetMemberEmail('');
      setTargetMemberRole('');
      onCreated(data.ticket);
      onOpenChange(false);
    } catch {
      showToast('Network error creating ticket.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-[var(--bx-accent)]" />
            {isStudent
              ? 'Submit Support or Team Request Ticket'
              : 'Create Ticket (Manual / Phone / Support / Team Request)'}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Every submitted ticket receives a unique tracking number (BX-TKT-xxxxxx) and full activity audit trail.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="tkt-type" className="text-xs">
                Ticket type
              </Label>
              <Select
                value={ticketType}
                onValueChange={(v) => {
                  if (v === 'Student Support' || v === 'Team Request') {
                    setTicketType(v);
                    if (v === 'Team Request' && !isStudent) {
                      setSource('Team Request');
                    }
                  }
                }}
              >
                <SelectTrigger id="tkt-type" className="w-full text-xs">
                  <SelectValue>{ticketType}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Student Support">Student Support</SelectItem>
                  <SelectItem value="Team Request">Team Request</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {ticketType === 'Student Support' ? (
              <div className="space-y-1.5">
                <Label htmlFor="tkt-cat" className="text-xs">
                  Issue category
                </Label>
                <Select
                  value={category}
                  onValueChange={(v) => v && setCategory(v as TicketCategory)}
                >
                  <SelectTrigger id="tkt-cat" className="w-full text-xs">
                    <SelectValue>{category}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {STUDENT_SUPPORT_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="tkt-team-type" className="text-xs">
                  Team request action
                </Label>
                <Select
                  value={teamRequestType}
                  onValueChange={(v) => v && setTeamRequestType(v as TeamRequestType)}
                >
                  <SelectTrigger id="tkt-team-type" className="w-full text-xs">
                    <SelectValue>{teamRequestType}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {TEAM_REQUEST_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="tkt-priority" className="text-xs">
                Priority
              </Label>
              <Select
                value={priority}
                onValueChange={(v) => v && setPriority(v as TicketPriority)}
              >
                <SelectTrigger id="tkt-priority" className="w-full text-xs">
                  <SelectValue>{priority}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {TICKET_PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {!isStudent && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tkt-source" className="text-xs">
                  Channel / Source
                </Label>
                <Select
                  value={source}
                  onValueChange={(v) => v && setSource(v as TicketSource)}
                >
                  <SelectTrigger id="tkt-source" className="w-full bg-white text-xs">
                    <SelectValue>{source}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {TICKET_SOURCES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tkt-student-lookup" className="text-xs">
                  Prefill from student directory
                </Label>
                <Select
                  value={requesterId}
                  onValueChange={(v) => v && handleSelectStudentFromDirectory(v)}
                >
                  <SelectTrigger id="tkt-student-lookup" className="w-full bg-white text-xs">
                    <SelectValue>
                      {requesterId === 'custom'
                        ? 'Enter requester manually'
                        : (() => {
                            const s = state.students.find((st) => st.id === requesterId);
                            return s ? `${s.name} (${s.studentId})` : 'Choose student';
                          })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="custom">Enter requester manually</SelectItem>
                    {state.students.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} · {s.studentId} ({s.departmentCode})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="tkt-req-name" className="text-xs">
                Requester name <span className="text-rose-600">*</span>
              </Label>
              <Input
                id="tkt-req-name"
                value={requesterName}
                disabled={isStudent}
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="Student or caller name"
              />
              {errors.requesterName && (
                <p className="text-xs font-medium text-rose-600">{errors.requesterName}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tkt-req-email" className="text-xs">
                Requester email <span className="text-rose-600">*</span>
              </Label>
              <Input
                id="tkt-req-email"
                type="email"
                value={requesterEmail}
                disabled={isStudent}
                onChange={(e) => setRequesterEmail(e.target.value)}
                placeholder="student@student.buildx.edu"
              />
              {errors.requesterEmail && (
                <p className="text-xs font-medium text-rose-600">{errors.requesterEmail}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tkt-dept" className="text-xs">
                Department
              </Label>
              <Select
                value={departmentCode}
                onValueChange={(v) => v && setDepartmentCode(v)}
              >
                <SelectTrigger id="tkt-dept" className="w-full text-xs">
                  <SelectValue>{departmentCode}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {state.departments.map((d) => (
                    <SelectItem key={d.id} value={d.code}>
                      {d.code} — {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tkt-stu-id" className="text-xs">
                Student ID / Phone (optional)
              </Label>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  id="tkt-stu-id"
                  value={studentId}
                  disabled={isStudent && Boolean(currentUser?.studentId)}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="BX2026..."
                />
                <Input
                  aria-label="Phone or contact info"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="+91 98..."
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="tkt-project" className="text-xs">
                Related project {ticketType === 'Team Request' ? '(recommended)' : '(optional)'}
              </Label>
              <Select value={projectId} onValueChange={(v) => v && setProjectId(v)}>
                <SelectTrigger id="tkt-project" className="w-full text-xs">
                  <SelectValue>
                    {projectId === 'none'
                      ? 'No linked project'
                      : (() => {
                          const p = selectableProjects.find((pr) => pr.id === projectId);
                          return p ? `${p.code} — ${p.title}` : 'Selected project';
                        })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No linked project</SelectItem>
                  {selectableProjects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} — {p.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isSuperAdmin && (
              <div className="space-y-1.5">
                <Label htmlFor="tkt-assignee" className="text-xs">
                  Initial Admin assignment (optional)
                </Label>
                <Select
                  value={assignedAdminId}
                  onValueChange={(v) => v && setAssignedAdminId(v)}
                >
                  <SelectTrigger id="tkt-assignee" className="w-full text-xs">
                    <SelectValue>
                      {assignedAdminId === 'unassigned'
                        ? 'Leave Unassigned'
                        : (() => {
                            const a = assignees.find((u) => u.id === assignedAdminId);
                            return a ? `${a.name} (${a.departmentCode ?? 'All'})` : 'Selected Admin';
                          })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Leave Unassigned</SelectItem>
                    {assignees.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name} · {a.role === 'super_admin' ? 'Super Admin' : 'Admin'}{' '}
                        {a.departmentScopes?.length ? `(${a.departmentScopes.join(', ')})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {ticketType === 'Team Request' && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tkt-tm-name" className="text-xs">
                  Target team member name
                </Label>
                <Input
                  id="tkt-tm-name"
                  value={targetMemberName}
                  onChange={(e) => setTargetMemberName(e.target.value)}
                  placeholder="e.g. Deepak"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tkt-tm-id" className="text-xs">
                  Target member Student ID
                </Label>
                <Input
                  id="tkt-tm-id"
                  value={targetMemberStudentId}
                  onChange={(e) => setTargetMemberStudentId(e.target.value)}
                  placeholder="e.g. BX2025EC091"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tkt-tm-email" className="text-xs">
                  Target member email
                </Label>
                <Input
                  id="tkt-tm-email"
                  type="email"
                  value={targetMemberEmail}
                  onChange={(e) => setTargetMemberEmail(e.target.value)}
                  placeholder="member@student.buildx.edu"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tkt-tm-role" className="text-xs">
                  Team role / responsibility
                </Label>
                <Input
                  id="tkt-tm-role"
                  value={targetMemberRole}
                  onChange={(e) => setTargetMemberRole(e.target.value)}
                  placeholder="e.g. Firmware & Lab Testing"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="tkt-title" className="text-xs">
              Subject <span className="text-rose-600">*</span>
            </Label>
            <Input
              id="tkt-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Concise summary of the issue or request"
            />
            {errors.title && (
              <p className="text-xs font-medium text-rose-600">{errors.title}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tkt-desc" className="text-xs">
              Description <span className="text-rose-600">*</span>
            </Label>
            <Textarea
              id="tkt-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include error details, steps to reproduce, or requested changes..."
            />
            {errors.description && (
              <p className="text-xs font-medium text-rose-600">{errors.description}</p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Supporting attachments (optional)</Label>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => void handleFileUpload(e.target.files)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="gap-1.5 text-xs"
              >
                <Paperclip className="h-3.5 w-3.5" />
                {uploading ? 'Uploading…' : 'Attach files'}
              </Button>
            </div>
            {attachments.length > 0 && (
              <ul className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                {attachments.map((att) => (
                  <li
                    key={att.id}
                    className="flex items-center justify-between gap-2 text-xs text-slate-700"
                  >
                    <span className="truncate font-medium">
                      {att.fileName}{' '}
                      <span className="text-slate-400">
                        ({formatAttachmentSize(att.sizeBytes)})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                      }
                      aria-label={`Remove ${att.fileName}`}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || uploading}
              className="bx-accent-btn text-xs"
            >
              {submitting ? 'Submitting…' : 'Create Ticket'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
