'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Lightbulb,
  Mail,
  Plus,
  Search,
  Send,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { DirectoryPersonPicker } from '@/components/common/DirectoryPersonPicker';
import {
  AvatarMonogram,
  EmptyState,
  PageHeroBanner,
  StatusTag,
  SummaryStatCard,
} from '@/components/common/UiPrimitives';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label, Textarea } from '@/components/ui/input-primitives';
import { useBuildX } from '@/context/BuildXContext';
import { formatDisplayDate } from '@/lib/analytics';
import type { ProjectRequest, ProjectRequestAdminStatus, Student } from '@/types/buildx';

export function ProjectRequestsPage() {
  const { state, showToast, refreshState } = useBuildX();
  const user = state.currentUser;
  const canReview =
    user?.role === 'super_admin' ||
    user?.role === 'admin' ||
    user?.role === 'principal' ||
    user?.role === 'hod';

  const [requests, setRequests] = useState<ProjectRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ProjectRequestAdminStatus>('ALL');

  // Admin Decision Modal
  const [decisionTarget, setDecisionTarget] = useState<{
    request: ProjectRequest;
    decision: 'Approved' | 'Rejected';
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [deciding, setDeciding] = useState(false);

  // Submit / Simulate Student Project Request Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [ideaTitle, setIdeaTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('AI/ML');
  const [departmentCode, setDepartmentCode] = useState(
    user?.departmentCode || state.departments[0]?.code || 'CSE',
  );
  const [requester, setRequester] = useState<{
    name: string;
    email: string;
    studentId: string;
  }>({
    name: user?.role === 'student' ? user.name : '',
    email: user?.role === 'student' ? user.email : '',
    studentId: user?.role === 'student' ? (user.studentId ?? '') : '',
  });
  const [selectedTeam, setSelectedTeam] = useState<
    Array<{
      studentId: string;
      rollNumber: string;
      name: string;
      email: string;
      departmentCode: string;
      roleLabel: string;
    }>
  >([]);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/project-requests', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { requests?: ProjectRequest[] };
        setRequests(data.requests ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/project-requests', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { requests?: ProjectRequest[] } | null) => {
        if (!active) return;
        if (data?.requests) setRequests(data.requests);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'ALL' && r.adminStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        r.ideaTitle.toLowerCase().includes(q) ||
        r.requestCode.toLowerCase().includes(q) ||
        r.requesterName.toLowerCase().includes(q) ||
        r.requesterStudentId.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.teamMembers.some(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.rollNumber.toLowerCase().includes(q) ||
            m.email.toLowerCase().includes(q),
        )
      );
    });
  }, [requests, search, statusFilter]);

  const counts = useMemo(() => {
    const pending = requests.filter((r) => r.adminStatus === 'Pending').length;
    const approved = requests.filter((r) => r.adminStatus === 'Approved').length;
    const withRejections = requests.filter(
      (r) =>
        r.adminStatus === 'Approved' &&
        r.teamMembers.some((m) => m.responseStatus === 'Rejected'),
    ).length;
    return { total: requests.length, pending, approved, withRejections };
  }, [requests]);

  const addTeamStudent = (stu: Student) => {
    if (selectedTeam.some((m) => m.email.toLowerCase() === stu.email.toLowerCase())) {
      showToast(`${stu.name} is already in the team list.`, 'info');
      return;
    }
    setSelectedTeam((prev) => [
      ...prev,
      {
        studentId: stu.id,
        rollNumber: stu.studentId,
        name: stu.name,
        email: stu.email,
        departmentCode: stu.departmentCode,
        roleLabel: 'Team Member',
      },
    ]);
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/project-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ideaTitle,
          description,
          category,
          departmentCode,
          requesterName: requester.name,
          requesterEmail: requester.email,
          requesterStudentId: requester.studentId,
          teamMembers: selectedTeam,
        }),
      });
      const data = (await res.json()) as { error?: string; request?: ProjectRequest };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to submit project request.', 'error');
        return;
      }
      showToast(`Project request ${data.request?.requestCode ?? ''} submitted.`, 'success');
      setCreateOpen(false);
      setIdeaTitle('');
      setDescription('');
      setSelectedTeam([]);
      await loadRequests();
      await refreshState();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    if (decisionTarget.decision === 'Rejected' && !decisionNote.trim()) {
      showToast('Please enter a reason for rejecting this request.', 'error');
      return;
    }
    setDeciding(true);
    try {
      const res = await fetch(
        `/api/project-requests/${encodeURIComponent(decisionTarget.request.id)}/decision`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision: decisionTarget.decision,
            note: decisionNote.trim() || undefined,
          }),
        },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to record decision.', 'error');
        return;
      }
      showToast(
        decisionTarget.decision === 'Approved'
          ? `Approved ${decisionTarget.request.requestCode} and emailed ${decisionTarget.request.teamMembers.length} team member(s).`
          : `Rejected ${decisionTarget.request.requestCode}.`,
        'success',
      );
      setDecisionTarget(null);
      setDecisionNote('');
      await loadRequests();
      await refreshState();
    } finally {
      setDeciding(false);
    }
  };

  const copyRespondLink = async (token?: string) => {
    if (!token) return;
    const url = `${window.location.origin}/project-requests/respond/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Copied team member response link.', 'info');
    } catch {
      showToast(url, 'info');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title="Project Requests & Team Approvals"
        description="Review student project ideas, abstracts, and requested team members from the directory. Approve to dispatch team invitation emails and track member responses."
        icon={Lightbulb}
        illustrationSrc="/assets/campus_building_wide.png"
        actions={
          <Button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="gap-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            New Project Request
          </Button>
        }
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        <SummaryStatCard
          label="Total Requests"
          value={counts.total}
          icon={FileText}
          tone="blue"
          active={statusFilter === 'ALL'}
          onClick={() => setStatusFilter('ALL')}
        />
        <SummaryStatCard
          label="Pending Admin Approval"
          value={counts.pending}
          icon={Clock}
          tone="amber"
          active={statusFilter === 'Pending'}
          onClick={() => setStatusFilter('Pending')}
        />
        <SummaryStatCard
          label="Approved & Emailed"
          value={counts.approved}
          icon={CheckCircle2}
          tone="emerald"
          active={statusFilter === 'Approved'}
          onClick={() => setStatusFilter('Approved')}
        />
        <SummaryStatCard
          label="With Team Rejections"
          value={counts.withRejections}
          icon={XCircle}
          tone="rose"
        />
      </div>

      {/* Filters */}
      <Card className="py-0">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search idea title, request code, student name or roll no..."
              className="h-9 pl-9 text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'Pending', 'Approved', 'Rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#e6f0ff] font-semibold text-[#1d4ed8]'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {st === 'ALL' ? 'All Requests' : st}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Requests List */}
      {loading ? (
        <Card className="p-10 text-center text-xs text-slate-500">
          Loading project requests…
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="No project requests found"
            description="Student project ideas and team member requests will appear here for admin approval."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => {
            const approvedMembers = req.teamMembers.filter(
              (m) => m.responseStatus === 'Approved',
            ).length;
            const rejectedMembers = req.teamMembers.filter(
              (m) => m.responseStatus === 'Rejected',
            ).length;

            return (
              <Card key={req.id} className="border-slate-200/80 shadow-xs">
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#165ec6]">
                          {req.requestCode}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {req.category} · {req.departmentCode}
                        </span>
                        <StatusTag status={req.adminStatus} />
                        {req.adminStatus === 'Approved' && (
                          <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800">
                            Team: {approvedMembers}/{req.teamMembers.length} Approved
                            {rejectedMembers > 0 ? ` · ${rejectedMembers} Rejected` : ''}
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{req.ideaTitle}</h3>
                      <p className="text-xs text-slate-500">
                        Requested by <strong className="text-slate-800">{req.requesterName}</strong>{' '}
                        ({req.requesterStudentId} · {req.requesterEmail}) ·{' '}
                        {formatDisplayDate(req.createdAt.slice(0, 10))}
                      </p>
                    </div>

                    {canReview && req.adminStatus === 'Pending' && (
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            setDecisionTarget({ request: req, decision: 'Approved' });
                            setDecisionNote('');
                          }}
                          className="gap-1.5 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve &amp; Email Team
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setDecisionTarget({ request: req, decision: 'Rejected' });
                            setDecisionNote('');
                          }}
                          className="gap-1.5 border-rose-200 text-xs text-rose-700 hover:bg-rose-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Description / Abstract */}
                  <div className="rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5 text-xs">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Idea Description / Abstract
                    </p>
                    <p className="whitespace-pre-wrap leading-relaxed text-slate-700">
                      {req.description}
                    </p>
                    {req.adminNote && (
                      <p className="mt-2 border-t border-slate-200 pt-2 text-[11px] text-slate-600">
                        <strong>Admin Note ({req.adminDecisionByName ?? 'Admin'}):</strong>{' '}
                        {req.adminNote}
                      </p>
                    )}
                  </div>

                  {/* Requested Team Members & Responses */}
                  <div className="space-y-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <Users className="h-3.5 w-3.5 text-[#1a73e8]" />
                      Requested Team Members ({req.teamMembers.length})
                    </p>
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                      {req.teamMembers.map((mem) => (
                        <div
                          key={mem.id}
                          className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <AvatarMonogram name={mem.name} size="sm" tone="accent" />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-900">{mem.name}</p>
                                <p className="truncate font-mono text-[10px] text-slate-500">
                                  {mem.rollNumber} · {mem.departmentCode}
                                </p>
                                <p className="truncate text-[10px] text-slate-500">{mem.email}</p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                mem.responseStatus === 'Approved'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : mem.responseStatus === 'Rejected'
                                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                                    : 'border-amber-200 bg-amber-50 text-amber-700'
                              }`}
                            >
                              {req.adminStatus === 'Pending'
                                ? 'Awaiting Admin'
                                : mem.responseStatus === 'Approved'
                                  ? 'Member Approved'
                                  : mem.responseStatus === 'Rejected'
                                    ? 'Member Rejected'
                                    : 'Mail Sent · Pending'}
                            </span>
                          </div>

                          {mem.responseNote && (
                            <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                              &ldquo;{mem.responseNote}&rdquo;
                            </p>
                          )}

                          {req.adminStatus === 'Approved' && mem.inviteToken && (
                            <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[10px] text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Mail className="h-3 w-3 text-slate-400" />
                                {mem.respondedAt
                                  ? `Responded ${formatDisplayDate(mem.respondedAt.slice(0, 10))}`
                                  : 'Invitation sent'}
                              </span>
                              <button
                                type="button"
                                onClick={() => void copyRespondLink(mem.inviteToken)}
                                className="inline-flex items-center gap-1 font-medium text-[#165ec6] hover:underline cursor-pointer"
                              >
                                <Copy className="h-3 w-3" />
                                Copy Response Link
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Admin Decision Dialog */}
      <Dialog
        open={Boolean(decisionTarget)}
        onOpenChange={(open) => !open && setDecisionTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {decisionTarget?.decision === 'Approved'
                ? 'Approve Project Request & Email Team'
                : 'Reject Project Request'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {decisionTarget?.decision === 'Approved'
                ? `Approving "${decisionTarget.request.ideaTitle}" will send personalized emails & notifications to all ${decisionTarget.request.teamMembers.length} selected team member(s) with Approve / Reject links.`
                : `Enter a rejection reason to notify ${decisionTarget?.request.requesterName}.`}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleDecision} className="space-y-3 text-xs">
            <div className="space-y-1.5">
              <Label htmlFor="req-decision-note">
                {decisionTarget?.decision === 'Approved'
                  ? 'Admin Note (Optional)'
                  : 'Rejection Reason *'}
              </Label>
              <Textarea
                id="req-decision-note"
                rows={3}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder={
                  decisionTarget?.decision === 'Approved'
                    ? 'Optional guidance or next steps for the team...'
                    : 'Explain why this project request is rejected...'
                }
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDecisionTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={deciding}
                variant={decisionTarget?.decision === 'Rejected' ? 'destructive' : 'default'}
                className="gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                {deciding
                  ? 'Processing…'
                  : decisionTarget?.decision === 'Approved'
                    ? 'Approve & Send Emails'
                    : 'Confirm Rejection'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New / Simulate Project Request Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Submit Project Request</DialogTitle>
            <DialogDescription className="text-xs">
              Send a project idea, abstract, and selected team members from the student directory.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateRequest} className="space-y-3.5 text-xs">
            {user?.role !== 'student' && (
              <DirectoryPersonPicker
                label="Select Requesting Student"
                placeholder="Search requesting student by name, roll no, or email..."
                students={state.students}
                selectedHint={
                  requester.email ? `${requester.name} (${requester.studentId})` : null
                }
                onSelectStudent={(stu) => {
                  setRequester({
                    name: stu.name,
                    email: stu.email,
                    studentId: stu.studentId,
                  });
                  setDepartmentCode(stu.departmentCode);
                }}
                onClear={() => setRequester({ name: '', email: '', studentId: '' })}
              />
            )}

            <div className="space-y-1.5">
              <Label htmlFor="req-title">Project Idea Title *</Label>
              <Input
                id="req-title"
                required
                value={ideaTitle}
                onChange={(e) => setIdeaTitle(e.target.value)}
                placeholder="e.g. Smart Campus Energy Grid Optimizer"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="req-cat">Category</Label>
                <Input
                  id="req-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="AI/ML, IoT, Web..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="req-dept">Department</Label>
                <select
                  id="req-dept"
                  value={departmentCode}
                  onChange={(e) => setDepartmentCode(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                >
                  {state.departments.map((d) => (
                    <option key={d.id} value={d.code}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="req-desc">Description / Abstract *</Label>
              <Textarea
                id="req-desc"
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the problem statement, architecture, and objectives..."
              />
            </div>

            <DirectoryPersonPicker
              label="Add Requested Team Members from Directory"
              placeholder="Search teammates by name, roll no, email, or dept..."
              students={state.students}
              onSelectStudent={addTeamStudent}
            />

            {selectedTeam.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="font-semibold text-slate-800">
                  Selected Team Members ({selectedTeam.length})
                </p>
                <div className="space-y-1.5">
                  {selectedTeam.map((m) => (
                    <div
                      key={m.email}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900">{m.name}</span>{' '}
                        <span className="font-mono text-[10px] text-slate-500">
                          ({m.rollNumber} · {m.departmentCode})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedTeam((prev) => prev.filter((x) => x.email !== m.email))
                        }
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="gap-1.5">
                <Send className="h-3.5 w-3.5" />
                {submitting ? 'Submitting…' : 'Submit Request'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
