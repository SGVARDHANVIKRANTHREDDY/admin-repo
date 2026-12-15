'use client';

import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  FileEdit,
  Forward,
  Inbox,
  Mail,
  MailOpen,
  Menu,
  Paperclip,
  PenSquare,
  Plus,
  Reply,
  RotateCcw,
  Search,
  Send,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
  EmailAttachmentList,
  EmailAttachmentsBar,
} from '@/components/settings/EmailAttachmentsBar';
import { AvatarMonogram } from '@/components/common/UiPrimitives';
import { useBuildX } from '@/context/BuildXContext';
import {
  countMailboxFolders,
  filterMailMessages,
  getAllDirectoryRecipients,
  parseRecipientInputList,
  validateComposeMailInput,
} from '@/lib/analytics';
import type {
  EmailAttachmentMeta,
  MailFolder,
  MailMessage,
  MailRecipientRef,
} from '@/types/buildx';

interface ComposeInitialState {
  key: string;
  mode: 'new' | 'reply' | 'forward' | 'draft';
  draftId?: string;
  inReplyToId?: string;
  to: MailRecipientRef[];
  subject: string;
  body: string;
  projectCode?: string;
  attachments?: EmailAttachmentMeta[];
}

function ComposeMailDialog({
  open,
  initial,
  senderName,
  senderEmail,
  onOpenChange,
}: {
  open: boolean;
  initial: ComposeInitialState;
  senderName: string;
  senderEmail: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { state, sendMailCompose, saveMailDraft } = useBuildX();
  const directory = useMemo(() => getAllDirectoryRecipients(state), [state]);

  const [recipients, setRecipients] = useState<MailRecipientRef[]>(initial.to);
  const [recipientEntry, setRecipientEntry] = useState('');
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [directoryQuery, setDirectoryQuery] = useState('');
  const [subject, setSubject] = useState(initial.subject);
  const [body, setBody] = useState(initial.body);
  const [projectCode, setProjectCode] = useState(initial.projectCode ?? '');
  const [attachments, setAttachments] = useState<EmailAttachmentMeta[]>(initial.attachments ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<'send' | 'draft' | null>(null);

  const filteredDirectory = useMemo(() => {
    const q = directoryQuery.trim().toLowerCase();
    const existingEmails = new Set(recipients.map((r) => r.email.toLowerCase()));
    return directory
      .filter((person) => !existingEmails.has(person.email.toLowerCase()))
      .filter((person) => {
        if (!q) return true;
        return (
          person.name.toLowerCase().includes(q) ||
          person.email.toLowerCase().includes(q) ||
          person.role.toLowerCase().includes(q) ||
          (person.departmentCode ?? '').toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [directory, directoryQuery, recipients]);

  const mergePendingEntry = (): {
    merged: MailRecipientRef[];
    invalidEmails: string[];
  } => {
    if (!recipientEntry.trim()) {
      return { merged: recipients, invalidEmails: [] };
    }
    const parsed = parseRecipientInputList(recipientEntry);
    const seen = new Set(recipients.map((r) => r.email.toLowerCase()));
    const merged = [...recipients];
    for (const r of parsed.recipients) {
      if (!seen.has(r.email.toLowerCase())) {
        seen.add(r.email.toLowerCase());
        merged.push(r);
      }
    }
    return { merged, invalidEmails: parsed.invalidEmails };
  };

  const commitRecipientEntry = () => {
    if (!recipientEntry.trim()) return;
    const { merged, invalidEmails } = mergePendingEntry();
    setRecipients(merged);
    if (invalidEmails.length > 0) {
      setErrors((prev) => ({
        ...prev,
        to: `Invalid email address: ${invalidEmails.join(', ')}`,
      }));
    } else {
      setRecipientEntry('');
      setErrors((prev) => ({ ...prev, to: '' }));
    }
  };

  const addDirectoryRecipient = (person: (typeof directory)[number]) => {
    const emailKey = person.email.toLowerCase();
    if (!recipients.some((r) => r.email.toLowerCase() === emailKey)) {
      setRecipients((prev) => [
        ...prev,
        {
          name: person.name,
          email: person.email,
          role: person.role,
          departmentCode: person.departmentCode,
        },
      ]);
    }
    setErrors((prev) => ({ ...prev, to: '' }));
    setDirectoryQuery('');
  };

  const removeRecipient = (email: string) => {
    setRecipients((prev) => prev.filter((r) => r.email.toLowerCase() !== email.toLowerCase()));
  };

  const handleSaveDraft = async () => {
    const { merged, invalidEmails } = mergePendingEntry();
    const validation = validateComposeMailInput({
      recipients: merged,
      invalidEmails,
      subject,
      body,
      isDraft: true,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setSubmitting('draft');
    const res = await saveMailDraft({
      draftId: initial.draftId,
      to: merged,
      invalidEmails,
      subject,
      body,
      projectCode: projectCode.trim() || undefined,
      attachments,
    });
    setSubmitting(null);
    if (res.ok) {
      onOpenChange(false);
    } else if (res.errors) {
      setErrors(res.errors);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const { merged, invalidEmails } = mergePendingEntry();
    const validation = validateComposeMailInput({
      recipients: merged,
      invalidEmails,
      subject,
      body,
      isDraft: false,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    setSubmitting('send');
    const res = await sendMailCompose({
      draftId: initial.draftId,
      to: merged,
      invalidEmails,
      subject,
      body,
      inReplyToId: initial.inReplyToId,
      category: initial.mode === 'reply' ? 'Reply' : initial.mode === 'forward' ? 'Forward' : 'Direct Email',
      projectCode: projectCode.trim() || undefined,
      attachments,
    });
    setSubmitting(null);
    if (res.ok) {
      onOpenChange(false);
    } else if (res.errors) {
      setErrors(res.errors);
    }
  };

  const dialogHeading =
    initial.mode === 'reply'
      ? 'Reply to message'
      : initial.mode === 'forward'
        ? 'Forward message'
        : initial.mode === 'draft'
          ? 'Edit draft'
          : 'Compose email';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{dialogHeading}</DialogTitle>
          <DialogDescription>
            Sending from <span className="font-medium text-slate-900">{senderName}</span> &lt;
            <span className="font-mono">{senderEmail}</span>&gt;.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSend} noValidate className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="compose-to-input" className="text-xs">
                To
              </Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDirectoryOpen((v) => !v)}
                className="h-7 gap-1 bg-white px-2.5 text-xs"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {directoryOpen ? 'Hide directory' : 'Add from directory'}
              </Button>
            </div>

            {recipients.length > 0 && (
              <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-2">
                {recipients.map((r) => (
                  <span
                    key={r.email}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-800"
                  >
                    <span className="font-medium">{r.name}</span>
                    <span className="font-mono text-[11px] text-slate-500">&lt;{r.email}&gt;</span>
                    <button
                      type="button"
                      aria-label={`Remove ${r.email}`}
                      onClick={() => removeRecipient(r.email)}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <Input
                id="compose-to-input"
                type="text"
                placeholder="Enter recipient email address(es), separated by commas or Enter"
                value={recipientEntry}
                onChange={(e) => {
                  setRecipientEntry(e.target.value);
                  setErrors((prev) => ({ ...prev, to: '' }));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && recipientEntry.trim()) {
                    e.preventDefault();
                    commitRecipientEntry();
                  }
                }}
              />
              {recipientEntry.trim() && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={commitRecipientEntry}
                  className="shrink-0 bg-white text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              )}
            </div>

            {directoryOpen && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                <Input
                  type="search"
                  aria-label="Search directory recipients"
                  placeholder="Search student, HOD, principal, or department..."
                  value={directoryQuery}
                  onChange={(e) => setDirectoryQuery(e.target.value)}
                  className="h-8 bg-white text-xs"
                />
                <div className="max-h-36 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                  {filteredDirectory.length === 0 ? (
                    <p className="p-3 text-center text-xs text-slate-500">
                      No matching directory contacts.
                    </p>
                  ) : (
                    filteredDirectory.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => addDirectoryRecipient(person)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-slate-50 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">{person.name}</p>
                          <p className="truncate font-mono text-[11px] text-slate-500">
                            {person.email}
                          </p>
                        </div>
                        <span className="shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          {person.role}
                          {person.departmentCode ? ` · ${person.departmentCode}` : ''}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {errors.to && <p className="text-xs text-rose-600">{errors.to}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="compose-subject" className="text-xs">
                Subject
              </Label>
              <Input
                id="compose-subject"
                type="text"
                placeholder="Enter email subject"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setErrors((prev) => ({ ...prev, subject: '' }));
                }}
              />
              {errors.subject && <p className="text-xs text-rose-600">{errors.subject}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="compose-project-code" className="text-xs">
                Project tag (optional)
              </Label>
              <Input
                id="compose-project-code"
                type="text"
                placeholder="e.g. PR1"
                value={projectCode}
                onChange={(e) => setProjectCode(e.target.value.toUpperCase())}
                className="font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="compose-body" className="text-xs">
              Message
            </Label>
            <Textarea
              id="compose-body"
              rows={6}
              placeholder="Write your message..."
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
            inputId="compose-attachments-input"
            disabled={submitting !== null}
          />

          <DialogFooter className="flex-wrap items-center justify-between gap-2 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              disabled={submitting !== null}
              onClick={handleSaveDraft}
              className="gap-1.5 bg-white text-xs"
            >
              <FileEdit className="h-3.5 w-3.5" />
              {submitting === 'draft' ? 'Saving draft…' : 'Save draft'}
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={submitting !== null}
                onClick={() => onOpenChange(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting !== null}
                className="gap-1.5 text-xs"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting === 'send' ? 'Sending…' : 'Send email'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function MailboxClientPanel({
  senderName,
  senderEmail,
  composeTriggerSeq,
}: {
  senderName: string;
  senderEmail: string;
  composeTriggerSeq: number;
}) {
  const { state, navigate, mutateMail, bulkMutateMail } = useBuildX();
  const mailbox = useMemo(() => state.mailbox ?? [], [state.mailbox]);

  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [folder, setFolder] = useState<MailFolder>('inbox');
  const [filterMode, setFilterMode] = useState<'all' | 'unread' | 'starred'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeMailId, setActiveMailId] = useState<string | null>(
    mailbox.find((m) => m.folder === 'inbox')?.id ?? null,
  );
  const [composeState, setComposeState] = useState<ComposeInitialState | null>(null);
  const [lastHandledTrigger, setLastHandledTrigger] = useState(composeTriggerSeq);

  const effectiveCompose: ComposeInitialState | null = useMemo(() => {
    if (composeState) return composeState;
    if (composeTriggerSeq > lastHandledTrigger) {
      return {
        key: `trigger-${composeTriggerSeq}`,
        mode: 'new',
        to: [],
        subject: '',
        body: '',
      };
    }
    return null;
  }, [composeState, composeTriggerSeq, lastHandledTrigger]);

  const counts = useMemo(() => countMailboxFolders(mailbox), [mailbox]);

  const visibleMessages = useMemo(
    () =>
      filterMailMessages(mailbox, {
        folder,
        query: searchQuery,
        filter: filterMode,
      }),
    [mailbox, folder, searchQuery, filterMode],
  );

  const selectedMessage: MailMessage | null = useMemo(() => {
    if (visibleMessages.length === 0) return null;
    return visibleMessages.find((m) => m.id === activeMailId) ?? visibleMessages[0];
  }, [visibleMessages, activeMailId]);

  const allSelected =
    visibleMessages.length > 0 && visibleMessages.every((m) => selectedIds.includes(m.id));
  const someSelected =
    !allSelected && visibleMessages.some((m) => selectedIds.includes(m.id));

  const switchFolder = (nextFolder: MailFolder) => {
    setFolder(nextFolder);
    setSelectedIds([]);
    if (nextFolder !== 'inbox' && filterMode === 'unread') {
      setFilterMode('all');
    }
    const firstInFolder = filterMailMessages(mailbox, {
      folder: nextFolder,
      query: '',
      filter: 'all',
    })[0];
    setActiveMailId(firstInFolder?.id ?? null);
  };

  const openNewCompose = () => {
    setLastHandledTrigger(composeTriggerSeq);
    setComposeState({
      key: `new-${Date.now()}`,
      mode: 'new',
      to: [],
      subject: '',
      body: '',
    });
  };

  const openReply = (msg: MailMessage) => {
    const replyTarget: MailRecipientRef =
      msg.folder === 'sent' && msg.to[0]
        ? msg.to[0]
        : { name: msg.fromName, email: msg.fromEmail };
    const cleanSubject = msg.subject.startsWith('Re:') ? msg.subject : `Re: ${msg.subject}`;
    setComposeState({
      key: `reply-${msg.id}-${Date.now()}`,
      mode: 'reply',
      inReplyToId: msg.id,
      to: [replyTarget],
      subject: cleanSubject,
      body: `\n\n--- On ${msg.timestamp}, ${msg.fromName} <${msg.fromEmail}> wrote ---\n${msg.body}`,
      projectCode: msg.projectCode,
    });
  };

  const openForward = (msg: MailMessage) => {
    const cleanSubject = msg.subject.startsWith('Fwd:') ? msg.subject : `Fwd: ${msg.subject}`;
    setComposeState({
      key: `fwd-${msg.id}-${Date.now()}`,
      mode: 'forward',
      to: [],
      subject: cleanSubject,
      body: `\n\n--- Forwarded message ---\nFrom: ${msg.fromName} <${msg.fromEmail}>\nDate: ${msg.timestamp}\nSubject: ${msg.subject}\n\n${msg.body}`,
      projectCode: msg.projectCode,
      attachments: msg.attachments,
    });
  };

  const openDraftForEdit = (draft: MailMessage) => {
    setComposeState({
      key: `draft-${draft.id}-${Date.now()}`,
      mode: 'draft',
      draftId: draft.id,
      to: draft.to,
      subject: draft.subject === '(no subject)' ? '' : draft.subject,
      body: draft.body,
      projectCode: draft.projectCode,
      attachments: draft.attachments,
    });
  };

  const handleSelectMessage = (msg: MailMessage) => {
    if (msg.folder === 'drafts') {
      openDraftForEdit(msg);
      return;
    }
    setActiveMailId(msg.id);
    if (!msg.read) {
      void mutateMail(msg.id, 'mark_read');
    }
  };

  const toggleRowSelection = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSelectAll = () => {
    if (visibleMessages.length === 0) return;
    if (allSelected) {
      const visibleSet = new Set(visibleMessages.map((m) => m.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedIds(visibleMessages.map((m) => m.id));
    }
  };

  const runBulk = async (
    action:
      | 'mark_read'
      | 'mark_unread'
      | 'star'
      | 'unstar'
      | 'move_to_trash'
      | 'restore'
      | 'delete_forever'
      | 'empty_trash',
  ) => {
    const ok = await bulkMutateMail(selectedIds, action);
    if (ok) {
      setSelectedIds([]);
    }
  };

  const folderItems: {
    id: MailFolder;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    mutedCount?: number;
  }[] = [
    {
      id: 'inbox',
      label: 'Inbox',
      icon: Inbox,
      badge: counts.inboxUnread > 0 ? counts.inboxUnread : undefined,
      mutedCount: counts.inboxTotal,
    },
    {
      id: 'sent',
      label: 'Sent',
      icon: Send,
      mutedCount: counts.sentTotal,
    },
    {
      id: 'drafts',
      label: 'Drafts',
      icon: FileEdit,
      badge: counts.draftsTotal > 0 ? counts.draftsTotal : undefined,
    },
    {
      id: 'trash',
      label: 'Trash',
      icon: Trash2,
      mutedCount: counts.trashTotal,
    },
  ];

  const matchingProject = selectedMessage?.projectCode
    ? state.projects.find((p) => p.code === selectedMessage.projectCode)
    : undefined;

  return (
    <>
      <Card id="mailbox-workspace" className="overflow-hidden py-0 shadow-none">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Collapsible Folder Menu (visible only when menu icon is clicked) */}
          {folderMenuOpen && (
            <aside
              id="mailbox-folder-menu"
              aria-label="Mailbox folders"
              className="border-b border-slate-200 bg-slate-50/70 p-4 lg:col-span-3 lg:border-r lg:border-b-0 xl:col-span-2"
            >
              <Button
                type="button"
                onClick={openNewCompose}
                className="w-full justify-center gap-2 text-xs"
              >
                <PenSquare className="h-3.5 w-3.5" />
                Compose mail
              </Button>

              <nav aria-label="Mail folders" className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-1">
                {folderItems.map((item) => {
                  const Icon = item.icon;
                  const active = folder === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => switchFolder(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--bx-accent-soft)] font-semibold text-[var(--bx-accent-soft-text)]'
                          : 'font-medium text-slate-600 hover:bg-white hover:text-slate-900'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            active ? 'text-[var(--bx-accent)]' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' ? (
                        <span
                          className={`inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1.5 text-[11px] font-semibold tabular-nums ${
                            active
                              ? 'bg-[var(--bx-accent)] text-white'
                              : 'bg-white text-slate-800 border border-slate-200'
                          }`}
                        >
                          {item.badge}
                        </span>
                      ) : typeof item.mutedCount === 'number' ? (
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {item.mutedCount}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>

              <div className="mt-5 rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-[11px] font-medium text-slate-500">Mailbox summary</p>
                <div className="mt-2 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Unread inbox</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {counts.inboxUnread}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Starred threads</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {counts.starredTotal}
                    </span>
                  </div>
                </div>
              </div>
            </aside>
          )}

          {/* Message List Column */}
          <section
            aria-label="Mailbox messages"
            className={`flex flex-col border-b border-slate-200 lg:border-r lg:border-b-0 ${
              folderMenuOpen ? 'lg:col-span-4 xl:col-span-4' : 'lg:col-span-5 xl:col-span-5'
            }`}
          >
            <div className="space-y-2.5 border-b border-slate-200 bg-white p-3.5">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant={folderMenuOpen ? 'secondary' : 'outline'}
                  size="icon-sm"
                  onClick={() => setFolderMenuOpen((prev) => !prev)}
                  aria-label={folderMenuOpen ? 'Hide mailbox menu' : 'Show mailbox menu'}
                  aria-expanded={folderMenuOpen}
                  aria-controls="mailbox-folder-menu"
                  title={folderMenuOpen ? 'Hide folders menu' : 'Show folders menu'}
                  className="shrink-0"
                >
                  <Menu className="h-4 w-4" />
                </Button>
                <Checkbox
                  checked={allSelected}
                  indeterminate={someSelected}
                  onCheckedChange={toggleSelectAll}
                  disabled={visibleMessages.length === 0}
                  aria-label="Select all visible emails"
                />
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <Input
                    type="search"
                    aria-label="Search mailbox"
                    placeholder={`Search ${folder}…`}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-8 bg-slate-50/70 pl-8 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div role="group" aria-label="Filter mailbox messages" className="flex items-center gap-1">
                  {(['all', 'unread', 'starred'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFilterMode(mode)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                        filterMode === mode
                          ? 'bg-[var(--bx-accent-soft)] text-[var(--bx-accent-soft-text)] font-semibold'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                {folder === 'trash' && counts.trashTotal > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void runBulk('empty_trash')}
                    className="h-7 bg-white px-2 text-[11px] text-rose-700 hover:bg-rose-50"
                  >
                    Empty Trash
                  </Button>
                )}
              </div>

              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--bx-accent-border)] bg-[var(--bx-surface-tint)] px-2.5 py-2 text-xs">
                  <span className="font-medium text-slate-800 tabular-nums">
                    {selectedIds.length} selected
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {folder !== 'trash' ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void runBulk('mark_read')}
                          className="h-7 bg-white px-2 text-[11px]"
                        >
                          Read
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void runBulk('mark_unread')}
                          className="h-7 bg-white px-2 text-[11px]"
                        >
                          Unread
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void runBulk('move_to_trash')}
                          className="h-7 bg-white px-2 text-[11px] text-rose-700"
                        >
                          Trash
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void runBulk('restore')}
                          className="h-7 bg-white px-2 text-[11px]"
                        >
                          Restore
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void runBulk('delete_forever')}
                          className="h-7 bg-white px-2 text-[11px] text-rose-700"
                        >
                          Delete forever
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            <ul className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto bg-white">
              {visibleMessages.length === 0 ? (
                <li className="px-4 py-12 text-center">
                  <p className="text-xs font-semibold text-slate-800">
                    No messages in {folder}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {searchQuery || filterMode !== 'all'
                      ? 'Clear your search or filter to view messages.'
                      : 'Compose a new email or switch folders to view activity.'}
                  </p>
                </li>
              ) : (
                visibleMessages.map((msg) => {
                  const isActive = selectedMessage?.id === msg.id;
                  const isChecked = selectedIds.includes(msg.id);
                  const counterparty =
                    msg.folder === 'sent' || msg.folder === 'drafts'
                      ? msg.to.length > 0
                        ? `To: ${msg.to.map((r) => r.name).join(', ')}`
                        : 'Draft (no recipients)'
                      : msg.fromName;

                  return (
                    <li
                      key={msg.id}
                      className={`group flex items-start gap-2.5 px-3.5 py-3 transition-colors ${
                        isActive
                          ? 'bg-[var(--bx-accent-soft)]'
                          : !msg.read
                            ? 'bg-[var(--bx-surface-tint)] hover:bg-slate-50'
                            : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={() => toggleRowSelection(msg.id)}
                          aria-label={`Select email ${msg.subject}`}
                        />
                        <button
                          type="button"
                          onClick={() => void mutateMail(msg.id, 'toggle_star')}
                          aria-label={msg.starred ? `Unstar ${msg.subject}` : `Star ${msg.subject}`}
                          className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-amber-500 cursor-pointer"
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              msg.starred ? 'fill-amber-400 text-amber-500' : ''
                            }`}
                          />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectMessage(msg)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`truncate text-xs ${
                              !msg.read
                                ? 'font-bold text-slate-950'
                                : 'font-semibold text-slate-800'
                            }`}
                          >
                            {counterparty}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-slate-500 tabular-nums">
                            {msg.attachments && msg.attachments.length > 0 && (
                              <Paperclip
                                className="h-3 w-3 text-slate-400"
                                aria-label={`${msg.attachments.length} attachment(s)`}
                              />
                            )}
                            {msg.timestamp.slice(5)}
                          </span>
                        </div>

                        <p
                          className={`mt-0.5 truncate text-xs ${
                            !msg.read
                              ? 'font-semibold text-slate-900'
                              : 'font-medium text-slate-700'
                          }`}
                        >
                          {msg.subject}
                        </p>

                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {msg.snippet}
                        </p>

                        {(msg.projectCode || msg.category) && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {msg.projectCode && (
                              <span className="inline-flex items-center rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700">
                                {msg.projectCode}
                              </span>
                            )}
                            {msg.category && (
                              <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                {msg.category}
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </section>

          {/* Reading Pane */}
          <section
            aria-label="Email reading pane"
            className={`flex min-h-[460px] flex-col bg-white p-5 ${
              folderMenuOpen ? 'lg:col-span-5 xl:col-span-6' : 'lg:col-span-7 xl:col-span-7'
            }`}
          >
            {!selectedMessage ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <Mail className="h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  Select a message to read
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Choose an email from the list to inspect the full thread, reply, or forward.
                </p>
              </div>
            ) : (
              <div className="flex flex-1 flex-col">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedMessage.category && (
                        <span className="inline-flex items-center rounded-md border border-[var(--bx-accent-border)] bg-[var(--bx-accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--bx-accent-soft-text)]">
                          {selectedMessage.category}
                        </span>
                      )}
                      {selectedMessage.projectCode && matchingProject ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/projects/${matchingProject.id}`)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          {selectedMessage.projectCode}
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      ) : selectedMessage.projectCode ? (
                        <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                          {selectedMessage.projectCode}
                        </span>
                      ) : null}
                    </div>
                    <h2 className="mt-2 font-display text-lg font-bold tracking-tight text-slate-900">
                      {selectedMessage.subject}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedMessage.folder === 'drafts' && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => openDraftForEdit(selectedMessage)}
                        className="gap-1 text-xs"
                      >
                        <FileEdit className="h-3.5 w-3.5" />
                        Resume draft
                      </Button>
                    )}

                    {selectedMessage.folder !== 'trash' && selectedMessage.folder !== 'drafts' && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openReply(selectedMessage)}
                          className="gap-1 bg-white text-xs"
                        >
                          <Reply className="h-3.5 w-3.5" />
                          Reply
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openForward(selectedMessage)}
                          className="gap-1 bg-white text-xs"
                        >
                          <Forward className="h-3.5 w-3.5" />
                          Forward
                        </Button>
                      </>
                    )}

                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() =>
                        void mutateMail(
                          selectedMessage.id,
                          selectedMessage.read ? 'mark_unread' : 'mark_read',
                        )
                      }
                      aria-label={selectedMessage.read ? 'Mark as unread' : 'Mark as read'}
                      className="bg-white"
                    >
                      {selectedMessage.read ? (
                        <Mail className="h-3.5 w-3.5 text-slate-600" />
                      ) : (
                        <MailOpen className="h-3.5 w-3.5 text-slate-600" />
                      )}
                    </Button>

                    {selectedMessage.folder === 'trash' ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void mutateMail(selectedMessage.id, 'restore')}
                          className="gap-1 bg-white text-xs"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void mutateMail(selectedMessage.id, 'delete_forever')}
                          className="gap-1 bg-white text-xs text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete forever
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => void mutateMail(selectedMessage.id, 'move_to_trash')}
                        aria-label="Move to trash"
                        className="bg-white text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 py-3.5">
                  <div className="flex items-center gap-3">
                    <AvatarMonogram name={selectedMessage.fromName} tone="accent" size="md" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {selectedMessage.fromName}
                        </span>
                        {selectedMessage.fromRole && (
                          <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            {selectedMessage.fromRole}
                          </span>
                        )}
                      </div>
                      <p className="truncate font-mono text-[11px] text-slate-500">
                        {selectedMessage.fromEmail}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        To:{' '}
                        {selectedMessage.to.length > 0
                          ? selectedMessage.to
                              .map((r) => `${r.name} <${r.email}>`)
                              .join(', ')
                          : 'No recipients'}
                        {selectedMessage.recipientCount &&
                        selectedMessage.recipientCount > selectedMessage.to.length
                          ? ` (+${selectedMessage.recipientCount - selectedMessage.to.length} more)`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {selectedMessage.timestamp}
                  </span>
                </div>

                <div className="flex-1 space-y-5 py-5">
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800">
                    {selectedMessage.body}
                  </pre>

                  <EmailAttachmentList attachments={selectedMessage.attachments} />
                </div>

                {selectedMessage.folder !== 'trash' && selectedMessage.folder !== 'drafts' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                    <p className="text-[11px] text-slate-500">
                      {selectedMessage.deliveryMode === 'smtp'
                        ? 'Delivered via configured SMTP relay'
                        : 'Institutional mailbox thread'}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openReply(selectedMessage)}
                        className="gap-1.5 bg-white text-xs"
                      >
                        <Reply className="h-3.5 w-3.5" />
                        Reply to thread
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </Card>

      {effectiveCompose && (
        <ComposeMailDialog
          key={effectiveCompose.key}
          open={Boolean(effectiveCompose)}
          initial={effectiveCompose}
          senderName={senderName}
          senderEmail={senderEmail}
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setComposeState(null);
              setLastHandledTrigger(composeTriggerSeq);
            }
          }}
        />
      )}
    </>
  );
}
