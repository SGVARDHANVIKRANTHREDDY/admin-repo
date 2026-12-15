'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  History,
  Lock,
  Mail,
  MessageSquare,
  Paperclip,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label, Separator, Textarea } from '@/components/ui/input-primitives';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AvatarMonogram,
  EmptyState,
  StatusTag,
} from '@/components/common/UiPrimitives';
import { useBuildX } from '@/context/BuildXContext';
import { formatAttachmentSize } from '@/lib/analytics';
import {
  TICKET_PRIORITIES,
  TICKET_RESOLUTION_TYPES,
} from '@/lib/tickets-helpers';
import type {
  EmailAttachmentMeta,
  TicketDetailBundle,
  TicketPriority,
  TicketResolutionType,
  TicketStatus,
  UserAccount,
} from '@/types/buildx';

type TicketTab = 'conversation' | 'internal' | 'attachments' | 'activity';

export function TicketDetailPage({ ticketId }: { ticketId: string }) {
  const { navigate, showToast, refreshState } = useBuildX();

  const [bundle, setBundle] = useState<TicketDetailBundle | null>(null);
  const [assignees, setAssignees] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TicketTab>('conversation');
  const [composerMode, setComposerMode] = useState<'public' | 'info_request' | 'internal'>(
    'public',
  );
  const [replyText, setReplyText] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<EmailAttachmentMeta[]>([]);
  const [uploadingAtt, setUploadingAtt] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Action dialogs
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedAssigneeId, setSelectedAssigneeId] = useState('');
  const [assignNote, setAssignNote] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [resolveModalOpen, setResolveModalOpen] = useState(false);
  const [resolutionType, setResolutionType] = useState<TicketResolutionType>('Fixed');
  const [resolutionReason, setResolutionReason] = useState('');
  const [resolving, setResolving] = useState(false);

  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closeType, setCloseType] = useState<TicketResolutionType>('Fixed');
  const [closeReason, setCloseReason] = useState('');
  const [closing, setClosing] = useState(false);

  const [reopenModalOpen, setReopenModalOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopening, setReopening] = useState(false);

  const [escalateModalOpen, setEscalateModalOpen] = useState(false);
  const [escalateReason, setEscalateReason] = useState('');
  const [escalating, setEscalating] = useState(false);

  const applyDetailPayload = useCallback(
    (
      data: {
        bundle?: TicketDetailBundle;
        assignees?: UserAccount[];
        error?: string;
      },
      ok: boolean,
    ) => {
      if (!ok || !data.bundle) {
        setErrorMsg(data.error ?? 'Unable to load ticket.');
        setBundle(null);
        return;
      }
      setErrorMsg(null);
      setBundle(data.bundle);
      if (data.assignees) {
        setAssignees(data.assignees);
        setSelectedAssigneeId(
          (prev) => prev || data.bundle!.ticket.assignedAdminId || data.assignees![0]?.id || '',
        );
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/tickets/${encodeURIComponent(ticketId)}`, { cache: 'no-store' })
      .then(async (res) => ({
        ok: res.ok,
        data: (await res.json()) as {
          bundle?: TicketDetailBundle;
          assignees?: UserAccount[];
          error?: string;
        },
      }))
      .then(({ ok, data }) => {
        if (!cancelled) applyDetailPayload(data, ok);
      })
      .catch(() => {
        if (!cancelled) setErrorMsg('Network error loading ticket details.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ticketId, applyDetailPayload]);

  if (loading && !bundle) {
    return (
      <Card>
        <CardContent className="p-10 text-center text-xs text-slate-500">
          Loading ticket details…
        </CardContent>
      </Card>
    );
  }

  if (!bundle) {
    return (
      <Card>
        <EmptyState
          title="Ticket unavailable"
          description={errorMsg ?? 'The requested ticket could not be accessed.'}
          actionLabel="Back to Ticket Management"
          onAction={() => navigate('/tickets')}
        />
      </Card>
    );
  }

  const {
    ticket,
    messages,
    attachments,
    activities,
    assignmentHistory,
    emailDeliveries,
    linkedProject,
    permissions,
  } = bundle;

  const publicMessages = messages.filter((m) => m.visibility !== 'internal');
  const internalMessages = permissions.canInternalNote
    ? messages.filter((m) => m.visibility === 'internal')
    : [];

  const handleUploadAttachments = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingAtt(true);
    try {
      const fd = new FormData();
      for (const f of Array.from(files)) fd.append('files', f);
      const res = await fetch('/api/tickets/attachments', { method: 'POST', body: fd });
      const data = (await res.json()) as {
        attachments?: EmailAttachmentMeta[];
        error?: string;
      };
      if (!res.ok || !data.attachments) {
        showToast(data.error ?? 'Upload failed.', 'error');
        return;
      }
      setReplyAttachments((prev) => [...prev, ...data.attachments!]);
      showToast(`Uploaded ${data.attachments.length} file(s).`);
    } catch {
      showToast('Network error uploading files.', 'error');
    } finally {
      setUploadingAtt(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const postReply = async (mode: 'public' | 'info_request' | 'internal') => {
    if (!replyText.trim()) return;
    setSendingMsg(true);
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticket.id)}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: replyText,
          visibility: mode === 'internal' ? 'internal' : 'public',
          requestMoreInfo: mode === 'info_request',
          attachments: replyAttachments,
        }),
      });
      const data = (await res.json()) as { bundle?: TicketDetailBundle; error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to post message.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      setReplyText('');
      setReplyAttachments([]);
      showToast(
        mode === 'internal'
          ? 'Private internal note saved.'
          : mode === 'info_request'
            ? 'Requested more information from requester.'
            : 'Reply sent.',
      );
      await refreshState();
    } catch {
      showToast('Network error posting reply.', 'error');
    } finally {
      setSendingMsg(false);
    }
  };

  const handlePriorityChange = async (priority: TicketPriority) => {
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticket.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priority }),
      });
      const data = (await res.json()) as { bundle?: TicketDetailBundle; error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to update priority.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      showToast(`Priority set to ${priority}.`);
      await refreshState();
    } catch {
      showToast('Network error updating priority.', 'error');
    }
  };

  const handleStatusChange = async (status: TicketStatus) => {
    if (status === 'Closed') {
      setCloseModalOpen(true);
      return;
    }
    if (status === 'Reopened') {
      setReopenModalOpen(true);
      return;
    }
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticket.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = (await res.json()) as { bundle?: TicketDetailBundle; error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to update status.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      showToast(`Status updated to ${status}.`);
      await refreshState();
    } catch {
      showToast('Network error updating status.', 'error');
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssigneeId) return;
    setAssigning(true);
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticket.id)}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assigneeId: selectedAssigneeId, note: assignNote }),
      });
      const data = (await res.json()) as { bundle?: TicketDetailBundle; error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Assignment failed.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      setAssignNote('');
      setAssignModalOpen(false);
      showToast('Ticket assignment updated.');
      await refreshState();
    } catch {
      showToast('Network error assigning ticket.', 'error');
    } finally {
      setAssigning(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolutionReason.trim()) {
      showToast('Enter a resolution reason.', 'error');
      return;
    }
    setResolving(true);
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticket.id)}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resolutionType, resolutionReason }),
      });
      const data = (await res.json()) as { bundle?: TicketDetailBundle; error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to resolve ticket.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      setResolutionReason('');
      setResolveModalOpen(false);
      showToast('Ticket marked Resolved.');
      await refreshState();
    } catch {
      showToast('Network error resolving ticket.', 'error');
    } finally {
      setResolving(false);
    }
  };

  const handleCloseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closeReason.trim()) {
      showToast('A mandatory closure reason is required.', 'error');
      return;
    }
    setClosing(true);
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticket.id)}/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resolutionType: closeType, resolutionReason: closeReason }),
      });
      const data = (await res.json()) as { bundle?: TicketDetailBundle; error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to close ticket.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      setCloseReason('');
      setCloseModalOpen(false);
      showToast('Ticket closed with resolution reason.');
      await refreshState();
    } catch {
      showToast('Network error closing ticket.', 'error');
    } finally {
      setClosing(false);
    }
  };

  const handleReopenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reopenReason.trim()) {
      showToast('A mandatory reopening reason is required.', 'error');
      return;
    }
    setReopening(true);
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticket.id)}/reopen`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reopeningReason: reopenReason }),
      });
      const data = (await res.json()) as { bundle?: TicketDetailBundle; error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to reopen ticket.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      setReopenReason('');
      setReopenModalOpen(false);
      showToast('Ticket reopened cleanly.');
      await refreshState();
    } catch {
      showToast('Network error reopening ticket.', 'error');
    } finally {
      setReopening(false);
    }
  };

  const handleEscalateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalateReason.trim()) {
      showToast('Enter an escalation reason.', 'error');
      return;
    }
    setEscalating(true);
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticket.id)}/escalate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: escalateReason }),
      });
      const data = (await res.json()) as { bundle?: TicketDetailBundle; error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Escalation failed.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      setEscalateReason('');
      setEscalateModalOpen(false);
      showToast('Ticket escalated to Super Admin.');
      await refreshState();
    } catch {
      showToast('Network error escalating ticket.', 'error');
    } finally {
      setEscalating(false);
    }
  };

  const handleRetryEmail = async (deliveryId: string) => {
    try {
      const res = await fetch(
        `/api/tickets/${encodeURIComponent(ticket.id)}/email-retry`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deliveryId }),
        },
      );
      const data = (await res.json()) as { bundle?: TicketDetailBundle; error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Email retry failed.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      showToast('Email notification retried.');
    } catch {
      showToast('Network error retrying email delivery.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Header Strip matching Collage Ticket Details */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/tickets')}
            className="gap-1.5 bg-white text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Tickets
          </Button>
          <h1 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
            Ticket Details –{' '}
            <span className="font-mono text-[#1d4ed8]">#{ticket.ticketNumber}</span>
          </h1>
          <StatusTag status={ticket.status} />
          {ticket.escalated && (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
              <ShieldAlert className="h-3 w-3" />
              Escalated
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permissions.canAssign && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAssignModalOpen(true)}
              className="gap-1.5 bg-white text-xs"
            >
              <UserCheck className="h-3.5 w-3.5" />
              {ticket.assignedAdminName ? 'Reassign' : 'Assign Admin'}
            </Button>
          )}
          {permissions.canResolve && ticket.status !== 'Resolved' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setResolveModalOpen(true)}
              className="gap-1.5 border-emerald-200 bg-emerald-50 text-xs text-emerald-800 hover:bg-emerald-100"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Resolve
            </Button>
          )}
          {permissions.canClose && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCloseModalOpen(true)}
              className="gap-1.5 bg-white text-xs"
            >
              <Archive className="h-3.5 w-3.5" />
              Close Ticket
            </Button>
          )}
          {permissions.canReopen && (
            <Button
              type="button"
              size="sm"
              onClick={() => setReopenModalOpen(true)}
              className="gap-1.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reopen Ticket
            </Button>
          )}
        </div>
      </div>

      {permissions.isReadOnlyClosedByOtherAdmin && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-slate-300 bg-slate-100 px-4 py-3 text-xs text-slate-800"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
          <div>
            <p className="font-semibold">
              Read-only Closed Ticket Record (Handled by{' '}
              {ticket.closedByName ?? ticket.assignedAdminName ?? 'another Admin'})
            </p>
            <p className="mt-0.5 text-slate-600">
              Ordinary Admins can inspect closed records for accountability, but only Super Admin may reassign or reopen another Admin&apos;s closed ticket.
            </p>
          </div>
        </div>
      )}

      {/* 3-Column Workspace matching Reference Collage */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Ticket Information */}
        <div className="space-y-5 lg:col-span-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-display text-sm font-bold text-slate-900">
                Ticket Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div>
                <p className="text-[11px] font-medium text-slate-500">Title</p>
                <p className="mt-0.5 font-semibold text-slate-900">{ticket.title}</p>
              </div>

              <div>
                <p className="text-[11px] font-medium text-slate-500">Raised By</p>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <AvatarMonogram name={ticket.requesterName} size="sm" tone="accent" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      {ticket.requesterName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {ticket.studentId ?? ticket.requesterEmail}
                    </p>
                  </div>
                </div>
              </div>

              <Separator />

              <dl className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Department</dt>
                  <dd className="font-semibold text-slate-900">
                    {ticket.departmentCode ?? 'General'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Priority</dt>
                  <dd>
                    <StatusTag status={ticket.priority} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Type</dt>
                  <dd className="font-medium text-slate-900">{ticket.ticketType}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Source</dt>
                  <dd className="font-medium text-slate-900">{ticket.source}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Created On</dt>
                  <dd className="font-mono text-[11px] text-slate-700 tabular-nums">
                    {ticket.createdAt}
                  </dd>
                </div>
                {ticket.slaLabel && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Target SLA</dt>
                    <dd className="font-medium text-slate-900">{ticket.slaLabel}</dd>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>

          {linkedProject && (
            <Card className="border-blue-200/80 bg-[#eef5ff]/70">
              <CardHeader className="pb-2">
                <CardTitle className="font-display text-sm font-bold text-slate-900">
                  Linked Project
                </CardTitle>
                <CardDescription className="text-xs">
                  {linkedProject.code} — {linkedProject.title}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Project Status</span>
                  <StatusTag status={linkedProject.status} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Revisions</span>
                  <span className="font-semibold text-slate-900">
                    {ticket.projectRevisionCount ?? 0} rev(s)
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/projects/${linkedProject.id}`)}
                  className="w-full gap-1.5 bg-white text-xs"
                >
                  Open Project Review
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </CardContent>
            </Card>
          )}

          {ticket.teamDetails && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                  <Users className="h-4 w-4 text-[#1a73e8]" />
                  Team Request
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <p className="font-semibold text-slate-900">
                  {ticket.teamDetails.requestType}
                </p>
                {ticket.teamDetails.targetMemberName && (
                  <p className="text-slate-600">
                    Member: <strong>{ticket.teamDetails.targetMemberName}</strong>
                  </p>
                )}
                {ticket.teamDetails.targetMemberStudentId && (
                  <p className="font-mono text-slate-500">
                    {ticket.teamDetails.targetMemberStudentId}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Center Column: Tabbed Conversation, Internal Notes, Attachments, Activity Log */}
        <div className="lg:col-span-6">
          <Card className="overflow-hidden py-0">
            <Tabs
              value={activeTab}
              onValueChange={(v) => setActiveTab(v as TicketTab)}
            >
              <div className="px-5 pt-2">
                <TabsList>
                  <TabsTrigger value="conversation">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Conversation
                    <span className="rounded-full bg-[#e6f0ff] px-2 py-0.5 text-[11px] font-semibold text-[#1d4ed8] tabular-nums">
                      {publicMessages.length}
                    </span>
                  </TabsTrigger>

                  {permissions.canInternalNote && (
                    <TabsTrigger value="internal">
                      <Lock className="h-3.5 w-3.5" />
                      Internal Notes
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                        {internalMessages.length}
                      </span>
                    </TabsTrigger>
                  )}

                  <TabsTrigger value="attachments">
                    <Paperclip className="h-3.5 w-3.5" />
                    Attachments
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                      {attachments.length}
                    </span>
                  </TabsTrigger>

                  <TabsTrigger value="activity">
                    <History className="h-3.5 w-3.5" />
                    Activity Log
                  </TabsTrigger>
                </TabsList>
              </div>

              <div className="p-5">
                <TabsContent value="conversation" className="mt-0 space-y-4">
                  {/* Original Description */}
                  <div className="rounded-xl border border-blue-100 bg-[#f6f9ff] p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">
                        {ticket.requesterName} · Issue Description
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {ticket.createdAt}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                      {ticket.description}
                    </p>
                  </div>

                  {/* Public Messages */}
                  {publicMessages.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                      No replies recorded on this ticket yet.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {publicMessages.map((msg) => {
                        const isInfoReq = msg.messageType === 'info_request';
                        return (
                          <li
                            key={msg.id}
                            className={`rounded-xl border p-4 ${
                              isInfoReq
                                ? 'border-sky-200 bg-sky-50/70'
                                : 'border-slate-200/80 bg-white'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2">
                                <AvatarMonogram name={msg.authorName} size="sm" tone="accent" />
                                <div>
                                  <span className="font-semibold text-slate-900">
                                    {msg.authorName}
                                  </span>{' '}
                                  <span className="text-slate-500">· {msg.authorRole}</span>
                                </div>
                                {isInfoReq && (
                                  <span className="rounded-full border border-sky-200 bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                                    Info Requested
                                  </span>
                                )}
                              </div>
                              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                {msg.createdAt}
                              </span>
                            </div>
                            <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                              {msg.body}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {permissions.canReply && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void postReply(
                          composerMode === 'info_request' ? 'info_request' : 'public',
                        );
                      }}
                      className="space-y-3 border-t border-slate-100 pt-4"
                    >
                      {permissions.canEdit && ticket.status !== 'Closed' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setComposerMode('public')}
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                              composerMode !== 'info_request'
                                ? 'bg-[#e6f0ff] font-semibold text-[#1d4ed8]'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            Public Reply
                          </button>
                          <button
                            type="button"
                            onClick={() => setComposerMode('info_request')}
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                              composerMode === 'info_request'
                                ? 'bg-sky-100 font-semibold text-sky-900'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            Request More Info
                          </button>
                        </div>
                      )}

                      <Textarea
                        rows={3}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={
                          composerMode === 'info_request'
                            ? 'Ask the student for clarification or additional files (sets ticket to Waiting for Student)...'
                            : 'Type a reply...'
                        }
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => void handleUploadAttachments(e.target.files)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={uploadingAtt}
                            onClick={() => fileInputRef.current?.click()}
                            className="gap-1.5 text-xs"
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            {uploadingAtt ? 'Uploading…' : 'Attach files'}
                          </Button>
                          {replyAttachments.length > 0 && (
                            <span className="text-xs text-slate-600">
                              {replyAttachments.length} file(s) staged
                            </span>
                          )}
                        </div>

                        <Button
                          type="submit"
                          disabled={!replyText.trim() || sendingMsg || uploadingAtt}
                          className="gap-1.5 text-xs"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {sendingMsg
                            ? 'Sending…'
                            : composerMode === 'info_request'
                              ? 'Request Info'
                              : 'Send Reply'}
                        </Button>
                      </div>
                    </form>
                  )}
                </TabsContent>

                {permissions.canInternalNote && (
                  <TabsContent value="internal" className="mt-0 space-y-4">
                    <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                      <Lock className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <span>
                        Private internal notes are restricted to authorized institutional staff and never shown to students.
                      </span>
                    </div>

                    {internalMessages.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-amber-200 p-4 text-center text-xs text-slate-500">
                        No internal staff notes added yet.
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {internalMessages.map((msg) => (
                          <li
                            key={msg.id}
                            className="rounded-xl border border-amber-200 bg-amber-50/60 p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-slate-900">
                                {msg.authorName} ·{' '}
                                <span className="font-normal text-slate-500">{msg.authorRole}</span>
                              </span>
                              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                {msg.createdAt}
                              </span>
                            </div>
                            <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                              {msg.body}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void postReply('internal');
                      }}
                      className="space-y-3 border-t border-slate-100 pt-4"
                    >
                      <Textarea
                        rows={3}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write a private staff note (never visible to students or emailed)..."
                        className="border-amber-300 bg-amber-50/30"
                      />
                      <div className="flex justify-end">
                        <Button
                          type="submit"
                          disabled={!replyText.trim() || sendingMsg}
                          className="gap-1.5 bg-amber-700 text-xs text-white hover:bg-amber-800"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          {sendingMsg ? 'Saving…' : 'Save Internal Note'}
                        </Button>
                      </div>
                    </form>
                  </TabsContent>
                )}

                <TabsContent value="attachments" className="mt-0">
                  {attachments.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                      No files attached to this ticket yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
                      {attachments.map((att) => (
                        <li
                          key={att.id}
                          className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eef5ff] text-[#1a73e8]">
                              <FileText className="h-4 w-4" />
                            </span>
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="text-xs font-semibold text-slate-900">
                                  {att.fileName}
                                </p>
                                {att.visibility === 'internal' && (
                                  <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                    <Lock className="h-2.5 w-2.5" />
                                    Internal
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500">
                                {formatAttachmentSize(att.sizeBytes)} · Uploaded by{' '}
                                {att.uploadedByName} · {att.createdAt}
                              </p>
                            </div>
                          </div>
                          <a
                            href={`/api/tickets/attachments/${encodeURIComponent(att.id)}`}
                            download={att.fileName}
                            className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-blue-50/40"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>

                <TabsContent value="activity" className="mt-0 space-y-5">
                  <ul className="space-y-3 text-xs">
                    {activities.map((act) => (
                      <li
                        key={act.id}
                        className="rounded-xl border border-slate-100 bg-[#f8faff] p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{act.action}</span>
                          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                            {act.createdAt}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {act.actorName} ({act.actorRole})
                        </p>
                        {(act.previousValue || act.newValue) && (
                          <p className="mt-1 text-[11px] font-medium text-slate-700">
                            {act.previousValue ? `${act.previousValue} → ` : ''}
                            {act.newValue}
                          </p>
                        )}
                        {act.reasonOrNote && (
                          <p className="mt-1 text-[11px] text-slate-600">{act.reasonOrNote}</p>
                        )}
                      </li>
                    ))}
                  </ul>

                  {emailDeliveries.length > 0 && (
                    <div className="space-y-2.5 border-t border-slate-100 pt-4">
                      <h3 className="flex items-center gap-2 text-xs font-bold text-slate-900">
                        <Mail className="h-3.5 w-3.5 text-[#1a73e8]" />
                        Email Notifications
                      </h3>
                      <ul className="space-y-2 text-xs">
                        {emailDeliveries.map((del) => (
                          <li
                            key={del.id}
                            className="rounded-xl border border-slate-200/80 bg-white p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900">
                                {del.eventType.replace(/_/g, ' ')}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                  del.status === 'failed'
                                    ? 'bg-rose-100 text-rose-800'
                                    : del.status === 'sent'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-blue-100 text-[#1d4ed8]'
                                }`}
                              >
                                {del.status}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-[11px] text-slate-500">
                              To: {del.recipients.join(', ')}
                            </p>
                            {del.errorMessage && (
                              <p className="mt-1 text-[11px] text-rose-700">{del.errorMessage}</p>
                            )}
                            {del.status === 'failed' && permissions.canEdit && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => void handleRetryEmail(del.id)}
                                className="mt-2 h-7 gap-1 text-[11px]"
                              >
                                <RefreshCw className="h-3 w-3" />
                                Retry Delivery
                              </Button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </TabsContent>
              </div>
            </Tabs>
          </Card>
        </div>

        {/* Right Column: Actions & Ownership Controls */}
        <div className="space-y-5 lg:col-span-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-display text-sm font-bold text-slate-900">
                Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="space-y-1">
                <p className="text-[11px] text-slate-500">Assign To</p>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#f8faff] px-3 py-2">
                  <span className="truncate font-semibold text-slate-900">
                    {ticket.assignedAdminName ?? 'Unassigned'}
                  </span>
                  {permissions.canAssign && (
                    <button
                      type="button"
                      onClick={() => setAssignModalOpen(true)}
                      className="text-[11px] font-semibold text-[#1a73e8] hover:underline cursor-pointer"
                    >
                      Change
                    </button>
                  )}
                </div>
              </div>

              {permissions.canEdit && ticket.status !== 'Closed' && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="detail-status" className="text-xs">
                      Update Status
                    </Label>
                    <Select
                      value={ticket.status}
                      onValueChange={(v) => v && void handleStatusChange(v as TicketStatus)}
                    >
                      <SelectTrigger id="detail-status" className="w-full text-xs">
                        <SelectValue>{ticket.status}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="New">New</SelectItem>
                        <SelectItem value="Assigned">Assigned</SelectItem>
                        <SelectItem value="In Progress">In Progress</SelectItem>
                        <SelectItem value="Waiting for Student">Waiting for Student</SelectItem>
                        <SelectItem value="Resolved">Resolved</SelectItem>
                        <SelectItem value="Closed">Closed…</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="detail-priority" className="text-xs">
                      Priority
                    </Label>
                    <Select
                      value={ticket.priority}
                      onValueChange={(v) => v && void handlePriorityChange(v as TicketPriority)}
                    >
                      <SelectTrigger id="detail-priority" className="w-full text-xs">
                        <SelectValue>{ticket.priority}</SelectValue>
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

                  {permissions.canEscalate && !ticket.escalated && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setEscalateModalOpen(true)}
                      className="w-full gap-1.5 border-rose-200 bg-rose-50 text-xs text-rose-700 hover:bg-rose-100"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Escalate Ticket
                    </Button>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {(ticket.resolutionReason || ticket.closedAt || ticket.reopenedAt) && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="font-display text-sm font-bold text-slate-900">
                  Resolution Record
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {ticket.resolutionReason && (
                  <div className="rounded-xl border border-slate-200/80 bg-[#f8faff] p-3">
                    <p className="font-semibold text-slate-900">
                      {ticket.resolutionType ?? 'Resolution'}
                    </p>
                    <p className="mt-1 text-slate-700">{ticket.resolutionReason}</p>
                    {ticket.closedAt && (
                      <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                        Closed by {ticket.closedByName ?? 'Admin'} on {ticket.closedAt}
                      </p>
                    )}
                  </div>
                )}

                {ticket.reopenedAt && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3">
                    <p className="font-semibold text-indigo-900">Reopened Record</p>
                    <p className="mt-1 text-indigo-800">{ticket.reopeningReason}</p>
                    <p className="mt-1.5 font-mono text-[11px] text-indigo-700">
                      Reopened by {ticket.reopenedByName} on {ticket.reopenedAt}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {assignmentHistory.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="font-display text-sm font-bold text-slate-900">
                  Assignment History
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-xs">
                  {assignmentHistory.map((item) => (
                    <li
                      key={item.id}
                      className="border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0"
                    >
                      <p className="font-semibold text-slate-900">
                        {item.previousAssigneeName ?? 'Unassigned'} →{' '}
                        {item.newAssigneeName ?? 'Unassigned'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        by {item.assignedByName} · {item.createdAt}
                      </p>
                      {item.note && (
                        <p className="mt-1 text-[11px] text-slate-600">{item.note}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Assign Modal */}
      <Dialog open={assignModalOpen} onOpenChange={setAssignModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">
              {ticket.assignedAdminName ? 'Reassign Ticket' : 'Assign Ticket to Admin'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Select an active Admin account. Assignment history records who performed this change and when.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="assign-admin-select" className="text-xs">
                Active Admin Account
              </Label>
              <Select
                value={selectedAssigneeId}
                onValueChange={(v) => v && setSelectedAssigneeId(v)}
              >
                <SelectTrigger id="assign-admin-select" className="w-full text-xs">
                  <SelectValue>
                    {(() => {
                      const a = assignees.find((u) => u.id === selectedAssigneeId);
                      return a
                        ? `${a.name} (${a.departmentScopes?.join(', ') || 'All'})`
                        : 'Choose Admin…';
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {assignees.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      <div className="flex items-center gap-2">
                        <AvatarMonogram name={a.name} size="sm" tone="accent" />
                        <span>
                          {a.name} · {a.title ?? a.role}{' '}
                          {a.departmentScopes?.length ? `[${a.departmentScopes.join(', ')}]` : ''}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assign-note" className="text-xs">
                Assignment note (optional)
              </Label>
              <Input
                id="assign-note"
                value={assignNote}
                onChange={(e) => setAssignNote(e.target.value)}
                placeholder="Context for the assigned Admin..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAssignModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={assigning || !selectedAssigneeId}
                className="text-xs"
              >
                {assigning ? 'Assigning…' : 'Confirm Assignment'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Resolve Modal */}
      <Dialog open={resolveModalOpen} onOpenChange={setResolveModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Resolve Ticket</DialogTitle>
            <DialogDescription className="text-xs">
              Record the resolution outcome and notify the requester.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResolveSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="resolve-type" className="text-xs">
                Resolution Type
              </Label>
              <Select
                value={resolutionType}
                onValueChange={(v) => v && setResolutionType(v as TicketResolutionType)}
              >
                <SelectTrigger id="resolve-type" className="w-full text-xs">
                  <SelectValue>{resolutionType}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {TICKET_RESOLUTION_TYPES.map((rt) => (
                    <SelectItem key={rt} value={rt}>
                      {rt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="resolve-reason" className="text-xs">
                Resolution Reason <span className="text-rose-600">*</span>
              </Label>
              <Textarea
                id="resolve-reason"
                rows={3}
                value={resolutionReason}
                onChange={(e) => setResolutionReason(e.target.value)}
                placeholder="Explain how the issue was resolved..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setResolveModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={resolving} className="text-xs">
                {resolving ? 'Resolving…' : 'Mark Resolved'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Close Modal */}
      <Dialog open={closeModalOpen} onOpenChange={setCloseModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Close Ticket</DialogTitle>
            <DialogDescription className="text-xs">
              A mandatory resolution/closure reason is required and permanently preserved in audit history.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCloseSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="close-type" className="text-xs">
                Closure Classification
              </Label>
              <Select
                value={closeType}
                onValueChange={(v) => v && setCloseType(v as TicketResolutionType)}
              >
                <SelectTrigger id="close-type" className="w-full text-xs">
                  <SelectValue>{closeType}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {TICKET_RESOLUTION_TYPES.map((rt) => (
                    <SelectItem key={rt} value={rt}>
                      {rt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="close-reason" className="text-xs">
                Mandatory Closure Reason <span className="text-rose-600">*</span>
              </Label>
              <Textarea
                id="close-reason"
                rows={3}
                value={closeReason}
                onChange={(e) => setCloseReason(e.target.value)}
                placeholder="Enter final resolution or closure reason..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCloseModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={closing} className="text-xs">
                {closing ? 'Closing…' : 'Close Ticket'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reopen Modal */}
      <Dialog open={reopenModalOpen} onOpenChange={setReopenModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Reopen Closed Ticket</DialogTitle>
            <DialogDescription className="text-xs">
              Provide a mandatory reopening reason. The original closure reason and history will be preserved.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReopenSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reopen-reason" className="text-xs">
                Mandatory Reopening Reason <span className="text-rose-600">*</span>
              </Label>
              <Textarea
                id="reopen-reason"
                rows={3}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Explain why this ticket needs to be reopened..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReopenModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={reopening} className="text-xs">
                {reopening ? 'Reopening…' : 'Reopen Ticket'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Escalate Modal */}
      <Dialog open={escalateModalOpen} onOpenChange={setEscalateModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Escalate Ticket</DialogTitle>
            <DialogDescription className="text-xs">
              Flags the ticket as Escalated, raises priority to at least High, and alerts Super Admin.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEscalateSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="escalate-reason" className="text-xs">
                Escalation Reason <span className="text-rose-600">*</span>
              </Label>
              <Textarea
                id="escalate-reason"
                rows={3}
                value={escalateReason}
                onChange={(e) => setEscalateReason(e.target.value)}
                placeholder="Why does this ticket require escalation?"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEscalateModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={escalating}
                className="text-xs"
              >
                {escalating ? 'Escalating…' : 'Confirm Escalation'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
