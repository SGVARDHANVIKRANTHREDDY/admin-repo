'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  ArrowLeft,
  Check,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Ticket as TicketIcon,
  Upload,
  Users,
  X,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useBuildX } from '@/context/BuildXContext';
import { formatDisplayDate, getProjectVerificationRecords } from '@/lib/analytics';
import {
  AvatarMonogram,
  EmptyState,
  resolveProjectThumbnail,
  StatusTag,
} from '@/components/common/UiPrimitives';
import { ProjectDecisionEmailModal } from '@/components/modals/ProjectDecisionEmailModal';
import type { ProjectDocument, ProjectStatus, TicketRecord } from '@/types/buildx';

type DetailTab = 'details' | 'documents' | 'team' | 'history';

export function ProjectDetailPage({ projectId }: { projectId: string }) {
  const { state, navigate, addProjectComment, submitProjectRevision, showToast } = useBuildX();
  const isStudent = state.currentUser?.role === 'student';

  const [activeTab, setActiveTab] = useState<DetailTab>('details');
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<ProjectDocument | null>(null);
  const [decisionStatus, setDecisionStatus] = useState<ProjectStatus | null>(null);
  const [linkedTicket, setLinkedTicket] = useState<TicketRecord | null>(null);
  const [revisionOpen, setRevisionOpen] = useState(false);
  const [revDocName, setRevDocName] = useState('');
  const [revSummary, setRevSummary] = useState('');
  const [revNote, setRevNote] = useState('');
  const [submittingRev, setSubmittingRev] = useState(false);

  const project = state.projects.find((p) => p.id === projectId);

  useEffect(() => {
    if (!project) return;
    fetch(`/api/tickets?queue=project-reviews&q=${encodeURIComponent(project.code)}`, {
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : { tickets: [] }))
      .then((data: { tickets?: TicketRecord[] }) => {
        const match = (data.tickets ?? []).find((t) => t.projectId === project.id);
        setLinkedTicket(match ?? null);
      })
      .catch(() => undefined);
  }, [project]);

  const verificationRecord = project
    ? (getProjectVerificationRecords([project])[0] ?? null)
    : null;

  if (!project) {
    return (
      <Card>
        <EmptyState
          title="Project submission not found"
          description="The requested submission could not be located."
          actionLabel="Back to approvals"
          onAction={() => navigate('/projects')}
        />
      </Card>
    );
  }

  const thumbnail = resolveProjectThumbnail(project.category, project.title);
  const teamMembers = [
    { name: project.studentName, studentId: project.studentId, role: 'Project Lead' },
    ...(project.contributors ?? []).map((c) => ({
      name: c.name,
      studentId: c.studentId,
      role: c.role || 'Team Member',
    })),
  ];

  const handleDownload = (doc: ProjectDocument) => {
    const a = document.createElement('a');
    a.href = `/api/projects/${encodeURIComponent(project.id)}/documents/${encodeURIComponent(doc.id)}`;
    a.download = doc.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Downloaded ${doc.name}`);
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    const ok = await addProjectComment(project.id, commentText);
    setPostingComment(false);
    if (ok) setCommentText('');
  };

  return (
    <div className="space-y-5">
      {/* Top Back & Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/projects')}
            className="gap-1.5 bg-white text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Approvals
          </Button>
          <h1 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
            Project Review Details
          </h1>
        </div>
        <StatusTag status={project.status} />
      </div>

      {/* Hero Summary Card matching Reference Collage */}
      <Card className="overflow-hidden border-blue-200/70 bg-gradient-to-r from-[#f4f8ff] via-white to-[#eef5ff] py-0">
        <CardContent className="flex flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative h-28 w-44 shrink-0 overflow-hidden rounded-xl border border-blue-100 bg-white shadow-xs">
              <Image
                src={thumbnail}
                alt={project.title}
                width={314}
                height={170}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 space-y-2">
              <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">
                {project.title}
              </h2>
              <p className="line-clamp-2 max-w-2xl text-xs leading-relaxed text-slate-600">
                {project.abstract}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
                <span className="rounded-full border border-blue-200/80 bg-[#e6f0ff] px-2.5 py-0.5 font-semibold text-[#1d4ed8]">
                  {project.category}
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-semibold text-slate-700">
                  {project.departmentCode}
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-medium text-slate-600">
                  {teamMembers.length > 1 ? 'Team Project' : 'Individual Project'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-row gap-6 border-t border-blue-100/80 pt-3 text-xs md:flex-col md:gap-2.5 md:border-t-0 md:border-l md:pt-0 md:pl-6">
            <div>
              <p className="text-[11px] font-medium text-slate-500">Submitted On</p>
              <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                {formatDisplayDate(project.submittedDate)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Project ID</p>
              <p className="mt-0.5 font-mono font-bold text-[#1d4ed8]">{project.code}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Tabbed Review Workspace */}
        <div className="space-y-5 lg:col-span-8">
          <Card className="overflow-hidden py-0">
            <div className="px-5 pt-2">
              <Tabs
                value={activeTab}
                onValueChange={(v) => setActiveTab(v as DetailTab)}
              >
                <TabsList>
                  <TabsTrigger value="details">
                    <FileText className="h-3.5 w-3.5" />
                    Project Details
                  </TabsTrigger>
                  <TabsTrigger value="documents">
                    <Download className="h-3.5 w-3.5" />
                    Documents
                    <span className="rounded-full bg-[#e6f0ff] px-2 py-0.5 text-[11px] font-semibold text-[#1d4ed8] tabular-nums">
                      {project.documents.length}
                    </span>
                  </TabsTrigger>
                  <TabsTrigger value="team">
                    <Users className="h-3.5 w-3.5" />
                    Team Members
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                      {teamMembers.length}
                    </span>
                  </TabsTrigger>
                  <TabsTrigger value="history">
                    <History className="h-3.5 w-3.5" />
                    Review History
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="details" className="space-y-5 p-5">
                  <div className="space-y-2">
                    <h3 className="font-display text-sm font-bold text-slate-900">Abstract</h3>
                    <p className="rounded-xl border border-slate-100 bg-[#f8faff] p-4 text-xs leading-relaxed text-slate-700 sm:text-sm">
                      {project.abstract}
                    </p>
                  </div>

                  <Separator />

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                        <MessageSquare className="h-4 w-4 text-[#1a73e8]" />
                        Reviewer Comments
                      </h3>
                      <span className="text-[11px] text-slate-500">
                        Visible to student &amp; supervisor
                      </span>
                    </div>

                    {project.comments.length > 0 ? (
                      <ul className="space-y-2.5">
                        {project.comments.map((c) => (
                          <li
                            key={c.id}
                            className="rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-slate-900">
                                {c.author} ·{' '}
                                <span className="font-normal text-slate-500">{c.role}</span>
                              </span>
                              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                {c.timestamp}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                              {c.text}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                        No reviewer feedback comments yet.
                      </p>
                    )}

                    <form onSubmit={handlePostComment} className="space-y-2.5 pt-1">
                      <Label htmlFor="review-comment" className="text-xs">
                        Add Reviewer Comment
                      </Label>
                      <Textarea
                        id="review-comment"
                        rows={3}
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Write feedback for the student or supervisor…"
                      />
                      <div className="flex justify-end">
                        <Button
                          type="submit"
                          disabled={!commentText.trim() || postingComment}
                          className="text-xs"
                        >
                          {postingComment ? 'Posting…' : 'Post Comment'}
                        </Button>
                      </div>
                    </form>
                  </div>
                </TabsContent>

                <TabsContent value="documents" className="space-y-4 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-500">
                      {project.documents.length} submitted file(s) attached to {project.code}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setRevisionOpen(true)}
                      className="gap-1.5 text-xs"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload Revision
                    </Button>
                  </div>

                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
                    {project.documents.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eef5ff] text-[#1a73e8]">
                            <FileText className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-slate-900">{doc.name}</p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {doc.sizeLabel} · {doc.pages} pages
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Preview ${doc.name}`}
                            onClick={() => setPreviewDoc(doc)}
                            className="gap-1.5 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Preview
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Download ${doc.name}`}
                            onClick={() => handleDownload(doc)}
                            className="gap-1.5 text-xs"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </TabsContent>

                <TabsContent value="team" className="p-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {teamMembers.map((m) => (
                      <div
                        key={m.studentId + m.name}
                        className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5"
                      >
                        <AvatarMonogram name={m.name} size="md" tone="accent" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900">{m.name}</p>
                          <p className="font-mono text-[11px] text-slate-500">{m.studentId}</p>
                          <span className="mt-1 inline-block rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1d4ed8] ring-1 ring-blue-100">
                            {m.role}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="history" className="p-5">
                  <ul className="space-y-3">
                    {project.history.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900">{item.action}</span>
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {item.timestamp}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">by {item.actor}</p>
                        {item.note && <p className="mt-1.5 text-xs text-slate-700">{item.note}</p>}
                      </li>
                    ))}
                  </ul>
                </TabsContent>
              </Tabs>
            </div>
          </Card>

          {/* Persistent Review Action Bar */}
          <Card className="border-blue-200/70 bg-[#f7faff] py-0">
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-display text-sm font-bold text-slate-900">Review Action</p>
                <p className="text-xs text-slate-500">
                  {isStudent
                    ? 'Submit a revised project document for admin review.'
                    : 'Record an institutional verification decision or upload a revision.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRevisionOpen(true)}
                  className="gap-1.5 bg-white text-xs"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Revision
                </Button>
                {!isStudent && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setDecisionStatus('Under Review')}
                      className="gap-1.5 bg-white text-xs"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Under Review
                    </Button>
                    <Button
                      type="button"
                      onClick={() => setDecisionStatus('Approved')}
                      className="gap-1.5 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button
                      type="button"
                      onClick={() => setDecisionStatus('Revision Required')}
                      className="gap-1.5 bg-[#1a73e8] text-xs text-white hover:bg-[#1557b0]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Request Revision
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() => setDecisionStatus('Rejected')}
                      className="gap-1.5 text-xs"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Metadata, Linked Ticket, Verification Record */}
        <div className="space-y-5 lg:col-span-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-display text-sm font-bold text-slate-900">
                Project Information
              </CardTitle>
              <CardDescription className="text-xs">
                Submission metadata &amp; faculty supervisor
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3 pb-4">
                <AvatarMonogram name={project.studentName} size="md" tone="accent" />
                <div>
                  <p className="text-xs font-semibold text-slate-900">{project.studentName}</p>
                  <p className="font-mono text-[11px] text-slate-500">{project.studentId}</p>
                </div>
              </div>
              <Separator className="mb-4" />
              <dl className="space-y-3 text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Department</dt>
                  <dd className="text-right font-semibold text-slate-900">
                    {project.departmentCode} · {project.departmentName}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Category</dt>
                  <dd className="text-right font-medium text-slate-900">{project.category}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Supervisor</dt>
                  <dd className="text-right font-medium text-slate-900">{project.supervisor}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Submitted</dt>
                  <dd className="text-right font-medium text-slate-900 tabular-nums">
                    {formatDisplayDate(project.submittedDate)}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card className="border-blue-200/80 bg-[#eef5ff]/70">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                <TicketIcon className="h-4 w-4 text-[#1a73e8]" />
                Linked Project Review Ticket
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {linkedTicket ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#1d4ed8]">
                      {linkedTicket.ticketNumber}
                    </span>
                    <StatusTag status={linkedTicket.status} />
                  </div>
                  <p className="text-slate-600">
                    Assignee:{' '}
                    <strong className="text-slate-900">
                      {linkedTicket.assignedAdminName ?? 'Unassigned'}
                    </strong>{' '}
                    · Priority: <strong className="text-slate-900">{linkedTicket.priority}</strong>
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/tickets/${linkedTicket.id}`)}
                    className="w-full gap-1.5 bg-white text-xs"
                  >
                    Open Review Ticket
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </>
              ) : (
                <p className="text-slate-500">Loading linked Project Review ticket…</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Verification Record
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs">
              {verificationRecord ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <AvatarMonogram
                        name={verificationRecord.verifierName}
                        size="sm"
                        tone="accent"
                      />
                      <div>
                        <p className="font-semibold text-slate-900">
                          {verificationRecord.verifierName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {verificationRecord.verifierRole}
                        </p>
                      </div>
                    </div>
                    <StatusTag status={verificationRecord.decision} />
                  </div>
                  <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                    Verified on {verificationRecord.verifiedAt}
                  </p>
                  {verificationRecord.note && (
                    <p className="rounded-xl border border-slate-200/80 bg-[#f8faff] p-3 text-slate-700">
                      {verificationRecord.note}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-slate-500">Awaiting admin verification decision.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Document Preview Modal */}
      <Dialog open={Boolean(previewDoc)} onOpenChange={(open) => !open && setPreviewDoc(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{previewDoc?.name ?? 'Document preview'}</DialogTitle>
            <DialogDescription>
              {previewDoc ? `${previewDoc.sizeLabel} · ${previewDoc.pages} pages` : ''}
            </DialogDescription>
          </DialogHeader>
          {previewDoc && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-[#f8faff] p-5 text-sm leading-relaxed text-slate-700">
                <p className="text-xs font-semibold text-slate-900">Document summary</p>
                <p className="mt-2">{previewDoc.summary}</p>
                <p className="mt-4 text-xs font-semibold text-slate-900">Submission context</p>
                <p className="mt-1 text-xs text-slate-600">
                  Submitted by {project.studentName} ({project.studentId}) under supervision of{' '}
                  {project.supervisor}.
                </p>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setPreviewDoc(null)}>
                  Close
                </Button>
                <Button type="button" onClick={() => handleDownload(previewDoc)}>
                  Download copy
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ProjectDecisionEmailModal
        project={decisionStatus ? project : null}
        targetStatus={decisionStatus}
        onClose={() => setDecisionStatus(null)}
      />

      {/* Upload Revision Modal */}
      <Dialog open={revisionOpen} onOpenChange={setRevisionOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Upload Revised Project Document</DialogTitle>
            <DialogDescription className="text-xs">
              Attaches a revised file to {project.code} and updates/reopens the existing linked Project Review ticket without creating duplicate tickets.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmittingRev(true);
              const res = await submitProjectRevision(project.id, {
                documentName: revDocName,
                documentSummary: revSummary || revNote,
                revisionNote: revNote,
              });
              setSubmittingRev(false);
              if (res.ok) {
                if (res.linkedTicket) setLinkedTicket(res.linkedTicket);
                setRevDocName('');
                setRevSummary('');
                setRevNote('');
                setRevisionOpen(false);
              }
            }}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="rev-doc-name" className="text-xs">
                Revised Document Filename <span className="text-rose-600">*</span>
              </Label>
              <Input
                id="rev-doc-name"
                value={revDocName}
                onChange={(e) => setRevDocName(e.target.value)}
                placeholder="e.g. Revised_Thermal_Report_v2.pdf"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rev-doc-summary" className="text-xs">
                Document Summary (optional)
              </Label>
              <Input
                id="rev-doc-summary"
                value={revSummary}
                onChange={(e) => setRevSummary(e.target.value)}
                placeholder="Summary of updated measurements or schematics..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rev-note" className="text-xs">
                Revision Note <span className="text-rose-600">*</span>
              </Label>
              <Textarea
                id="rev-note"
                rows={3}
                value={revNote}
                onChange={(e) => setRevNote(e.target.value)}
                placeholder="Describe what was revised in response to reviewer feedback..."
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRevisionOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submittingRev || !revDocName.trim() || !revNote.trim()}
                className="text-xs"
              >
                {submittingRev ? 'Uploading…' : 'Submit Revision'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
