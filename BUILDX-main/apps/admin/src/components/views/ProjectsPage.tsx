'use client';

import { ReviewGate } from '@/components/projects/ReviewGate';
import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import {
  AlertCircle,
  Box,
  Check,
  CheckCircle2,
  Clock,
  FileSearch,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { useBuildX } from '@/context/BuildXContext';
import {
  filterProjects,
  filterVerifiedProjects,
  formatDisplayDate,
  getProjectVerificationRecords,
} from '@/lib/analytics';
import {
  AvatarMonogram,
  EmptyState,
  PageHeroBanner,
  Pagination,
  resolveProjectThumbnail,
  StatusTag,
  SummaryStatCard,
} from '@/components/common/UiPrimitives';
import { ProjectDecisionEmailModal } from '@/components/modals/ProjectDecisionEmailModal';
import type { ProjectStatus, ProjectSubmission } from '@/types/buildx';

const PAGE_SIZE = 8;
const SECTION_PAGE_SIZE = 6;

const TABS: ('All' | ProjectStatus)[] = [
  'All',
  'Pending',
  'Under Review',
  'Revision Required',
  'Approved',
  'Rejected',
];

const VERIFIED_TABS: ('All' | Exclude<ProjectStatus, 'Pending'>)[] = [
  'All',
  'Approved',
  'Rejected',
  'Revision Required',
  'Under Review',
];

type SortOrder = 'latest' | 'oldest' | 'title';

export function ProjectsPage() {
  const { state, navigate, createProjectSubmission } = useBuildX();
  const isStudent = state.currentUser?.role === 'student';

  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('IoT');
  const [newDept, setNewDept] = useState(
    state.currentUser?.departmentCode || state.departments[0]?.code || 'EEE',
  );
  const [newSupervisor, setNewSupervisor] = useState('');
  const [newAbstract, setNewAbstract] = useState('');
  const [newDocName, setNewDocName] = useState('');
  const [submittingProject, setSubmittingProject] = useState(false);

  const [activeTab, setActiveTab] = useState<'All' | ProjectStatus>('All');
  const [query, setQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('latest');
  const [page, setPage] = useState(1);

  const [decisionState, setDecisionState] = useState<{
    project: ProjectSubmission;
    status: ProjectStatus;
  } | null>(null);

  const [verifiedTab, setVerifiedTab] =
    useState<'All' | Exclude<ProjectStatus, 'Pending'>>('All');
  const [verifiedQuery, setVerifiedQuery] = useState('');
  const [verifiedPage, setVerifiedPage] = useState(1);
  const [verifiedDept, setVerifiedDept] = useState('all');
  const [verifiedCat, setVerifiedCat] = useState('all');
  const [verifiedSort, setVerifiedSort] = useState<SortOrder>('latest');

  const categories = useMemo(
    () => Array.from(new Set(state.projects.map((p) => p.category))).sort(),
    [state.projects],
  );

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: state.projects.length };
    for (const status of TABS) {
      if (status !== 'All') map[status] = 0;
    }
    for (const project of state.projects) {
      map[project.status] = (map[project.status] ?? 0) + 1;
    }
    return map;
  }, [state.projects]);

  const filtered = useMemo(() => {
    const list = filterProjects(state.projects, activeTab, query, deptFilter, catFilter);
    return [...list].sort((a, b) => {
      if (sortOrder === 'title') return a.title.localeCompare(b.title);
      if (sortOrder === 'oldest') return a.submittedDate.localeCompare(b.submittedDate);
      return b.submittedDate.localeCompare(a.submittedDate);
    });
  }, [state.projects, activeTab, query, deptFilter, catFilter, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const allVerificationRecords = useMemo(
    () => getProjectVerificationRecords(state.projects),
    [state.projects],
  );

  const verifiedCounts = useMemo(() => {
    const map: Record<string, number> = { All: allVerificationRecords.length };
    for (const tab of VERIFIED_TABS) {
      if (tab !== 'All') map[tab] = 0;
    }
    for (const record of allVerificationRecords) {
      map[record.decision] = (map[record.decision] ?? 0) + 1;
    }
    return map;
  }, [allVerificationRecords]);

  const filteredVerified = useMemo(
    () =>
      filterVerifiedProjects(allVerificationRecords, verifiedTab, verifiedQuery)
        .filter(
          (r) =>
            (verifiedDept === 'all' || r.project.departmentCode === verifiedDept) &&
            (verifiedCat === 'all' || r.project.category === verifiedCat),
        )
        .sort((a, b) => {
          if (verifiedSort === 'title') return a.project.title.localeCompare(b.project.title);
          const order = String(a.verifiedAt).localeCompare(String(b.verifiedAt));
          return verifiedSort === 'oldest' ? order : -order;
        }),
    [allVerificationRecords, verifiedTab, verifiedQuery, verifiedDept, verifiedCat, verifiedSort],
  );

  const resetVerifiedFilters = () => {
    setVerifiedTab('All');
    setVerifiedQuery('');
    setVerifiedDept('all');
    setVerifiedCat('all');
    setVerifiedSort('latest');
    setVerifiedPage(1);
  };

  const verifiedTotalPages = Math.max(
    1,
    Math.ceil(filteredVerified.length / SECTION_PAGE_SIZE),
  );
  const safeVerifiedPage = Math.min(verifiedPage, verifiedTotalPages);
  const paginatedVerified = filteredVerified.slice(
    (safeVerifiedPage - 1) * SECTION_PAGE_SIZE,
    safeVerifiedPage * SECTION_PAGE_SIZE,
  );

  const resetFilters = () => {
    setActiveTab('All');
    setQuery('');
    setDeptFilter('all');
    setCatFilter('all');
    setSortOrder('latest');
    setPage(1);
  };

  return (
    <div className="space-y-8">
      {/* PROJECT APPROVALS */}
      <section aria-labelledby="project-approvals-heading" className="space-y-5">
        <PageHeroBanner
          title={<span id="project-approvals-heading">Project Approvals</span>}
          description="Review student project submissions, inspect documentation, leave comments, and record verification decisions."
          illustrationSrc="/assets/achievement_trophy_flag.png"
          illustrationAlt="Project Approvals"
          actions={
            <>
              <a
                href="#project-verified"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50/40"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#1a73e8]" />
                Verified Log ({allVerificationRecords.length})
              </a>
              <Button
                type="button"
                onClick={() => setSubmitModalOpen(true)}
                className="gap-1.5 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                Submit Project
              </Button>
            </>
          }
        />

        {/* 6 Status Metric Cards */}
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6">
          <SummaryStatCard
            label="Total Projects"
            value={counts.All ?? 0}
            icon={Box}
            tone="blue"
            active={activeTab === 'All'}
            onClick={() => {
              setActiveTab('All');
              setPage(1);
            }}
          />
          <SummaryStatCard
            label="Verified"
            value={counts.Approved ?? 0}
            icon={CheckCircle2}
            tone="emerald"
            active={activeTab === 'Approved'}
            onClick={() => {
              setActiveTab('Approved');
              setPage(1);
            }}
          />
          <SummaryStatCard
            label="Pending"
            value={counts.Pending ?? 0}
            icon={Clock}
            tone="amber"
            active={activeTab === 'Pending'}
            onClick={() => {
              setActiveTab('Pending');
              setPage(1);
            }}
          />
          <SummaryStatCard
            label="Under Review"
            value={counts['Under Review'] ?? 0}
            icon={FileSearch}
            tone="indigo"
            active={activeTab === 'Under Review'}
            onClick={() => {
              setActiveTab('Under Review');
              setPage(1);
            }}
          />
          <SummaryStatCard
            label="Revision Required"
            value={counts['Revision Required'] ?? 0}
            icon={AlertCircle}
            tone="amber"
            active={activeTab === 'Revision Required'}
            onClick={() => {
              setActiveTab('Revision Required');
              setPage(1);
            }}
          />
          <SummaryStatCard
            label="Rejected"
            value={counts.Rejected ?? 0}
            icon={XCircle}
            tone="rose"
            active={activeTab === 'Rejected'}
            onClick={() => {
              setActiveTab('Rejected');
              setPage(1);
            }}
          />
        </div>

        <Card className="overflow-hidden py-0">
          {/* Underline Tabs */}
          <div className="px-5 pt-2">
            <Tabs
              value={activeTab}
              onValueChange={(v) => {
                if (v) {
                  setActiveTab(v as 'All' | ProjectStatus);
                  setPage(1);
                }
              }}
            >
              <TabsList>
                {TABS.map((tab) => (
                  <TabsTrigger key={tab} value={tab}>
                    <span>{tab === 'Approved' ? 'Verified' : tab}</span>
                    <span className="rounded-full bg-[#e6f0ff] px-2 py-0.5 text-[11px] font-semibold text-[#1d4ed8] tabular-nums">
                      {counts[tab] ?? 0}
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {/* Filters */}
          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="text"
                aria-label="Search projects"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search project title, student, or ID..."
                className="h-9 rounded-xl border-slate-200 bg-[#f8faff] pl-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={deptFilter}
                onValueChange={(v) => {
                  if (v) {
                    setDeptFilter(v);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger aria-label="Filter by department" className="h-9 w-36 rounded-xl bg-white text-xs">
                  <SelectValue>{deptFilter === 'all' ? 'All Departments' : deptFilter}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {state.departments.map((department) => (
                    <SelectItem key={department.id} value={department.code}>
                      {department.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={catFilter}
                onValueChange={(v) => {
                  if (v) {
                    setCatFilter(v);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger aria-label="Filter by category" className="h-9 w-36 rounded-xl bg-white text-xs">
                  <SelectValue>{catFilter === 'all' ? 'All Categories' : catFilter}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={sortOrder}
                onValueChange={(v) => v && setSortOrder(v as SortOrder)}
              >
                <SelectTrigger aria-label="Sort projects" className="h-9 w-32 rounded-xl bg-white text-xs">
                  <SelectValue>
                    {sortOrder === 'latest'
                      ? 'Sort: Latest'
                      : sortOrder === 'oldest'
                        ? 'Sort: Oldest'
                        : 'Sort: Title'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="latest">Sort: Latest</SelectItem>
                  <SelectItem value="oldest">Sort: Oldest</SelectItem>
                  <SelectItem value="title">Sort: Title</SelectItem>
                </SelectContent>
              </Select>

              {(activeTab !== 'All' || query || deptFilter !== 'all' || catFilter !== 'all') && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetFilters}
                  className="h-9 gap-1.5 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </Button>
              )}
            </div>
          </div>

          {paginated.length === 0 ? (
            <EmptyState
              title="No project submissions found"
              description="No submissions match the selected status tab and filters."
              actionLabel="Reset filters"
              onAction={resetFilters}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-5">Project Title</TableHead>
                  <TableHead className="px-4">Student(s)</TableHead>
                  <TableHead className="px-4">Department</TableHead>
                  <TableHead className="px-4">Category</TableHead>
                  <TableHead className="px-4">Submitted On</TableHead>
                  <TableHead className="px-4">Status</TableHead>
                  <TableHead className="px-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map((p) => {
                  const thumb = resolveProjectThumbnail(p.category, p.title);
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Image
                            src={thumb}
                            alt={p.category}
                            width={48}
                            height={28}
                            className="hidden h-9 w-14 shrink-0 rounded-lg border border-slate-200/70 bg-[#f4f7fc] object-cover sm:block"
                          />
                          <div className="min-w-0">
                            <a
                              href={`/projects/${p.id}`}
                              onClick={(e) => {
                                e.preventDefault();
                                navigate(`/projects/${p.id}`);
                              }}
                              className="font-semibold text-slate-900 transition-colors hover:text-[#1a73e8]"
                            >
                              {p.title}
                            </a>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                              {p.code} · {p.documents.length}{' '}
                              {p.documents.length === 1 ? 'file' : 'files'}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <AvatarMonogram name={p.studentName} size="sm" tone="accent" />
                          <div>
                            <p className="font-medium text-slate-900">{p.studentName}</p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {p.studentId}
                              {p.contributors && p.contributors.length > 0
                                ? ` +${p.contributors.length}`
                                : ''}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {p.departmentCode}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-slate-600">{p.category}</TableCell>
                      <TableCell className="px-4 py-3 text-slate-500 tabular-nums">
                        {formatDisplayDate(p.submittedDate)}
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <StatusTag status={p.status} />
                      </TableCell>
                      <TableCell className="px-5 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          {!isStudent && (
<ReviewGate project={p}>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                aria-label={`Approve ${p.title}`}
                                onClick={() =>
                                  setDecisionState({ project: p, status: 'Approved' })
                                }
                                className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                aria-label={`Reject ${p.title}`}
                                onClick={() =>
                                  setDecisionState({ project: p, status: 'Rejected' })
                                }
                                className="border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </ReviewGate>
                          )}

                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`More actions for ${p.title}`}
                                />
                              }
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem
                                onClick={() => navigate(`/projects/${p.id}`)}
                                className="text-xs"
                              >
                                Open review details
                              </DropdownMenuItem>
                              {!isStudent && (
                                <>
                                  {p.reviewClaimedById === state.currentUser?.id && (
<DropdownMenuItem
                                    onClick={() =>
                                      setDecisionState({
                                        project: p,
                                        status: 'Revision Required',
                                      })
                                    }
                                    className="text-xs text-amber-800"
                                  >
                                    Request revision
                                  </DropdownMenuItem>
)}
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            itemLabel="projects"
            onPageChange={setPage}
          />
        </Card>
      </section>

      {/* PROJECT VERIFIED LOG */}
      <section
        id="project-verified"
        aria-labelledby="project-verified-heading"
        className="space-y-4 border-t border-slate-200/80 pt-7"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e6f0ff] text-[#1a73e8] ring-1 ring-blue-200/70">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="project-verified-heading"
                className="font-display text-lg font-bold tracking-tight text-slate-900"
              >
                Project Verified Log
              </h2>
              <p className="text-xs text-slate-500">
                Verification trail of approved, rejected, revision-requested, and under-review projects.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-700 tabular-nums">
              {verifiedCounts.Approved ?? 0} Approved
            </span>
            <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 font-semibold text-rose-700 tabular-nums">
              {verifiedCounts.Rejected ?? 0} Rejected
            </span>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-800 tabular-nums">
              {(verifiedCounts['Revision Required'] ?? 0) +
                (verifiedCounts['Under Review'] ?? 0)}{' '}
              In Review / Revision
            </span>
          </div>
        </div>

        <Card className="overflow-hidden py-0">
          <div className="px-5 pt-2">
            <Tabs
              value={verifiedTab}
              onValueChange={(v) => {
                if (v) {
                  setVerifiedTab(v as 'All' | Exclude<ProjectStatus, 'Pending'>);
                  setVerifiedPage(1);
                }
              }}
            >
              <TabsList>
                {VERIFIED_TABS.map((tab) => (
                  <TabsTrigger key={tab} value={tab}>
                    <span>{tab === 'All' ? 'All Verified & Reviewed' : tab}</span>
                    <span className="rounded-full bg-[#e6f0ff] px-2 py-0.5 text-[11px] font-semibold text-[#1d4ed8] tabular-nums">
                      {verifiedCounts[tab] ?? 0}
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="text"
                aria-label="Search verified projects or admin verifier"
                value={verifiedQuery}
                onChange={(e) => {
                  setVerifiedQuery(e.target.value);
                  setVerifiedPage(1);
                }}
                placeholder="Search by project, student, or verifier admin name…"
                className="h-9 rounded-xl border-slate-200 bg-[#f8faff] pl-9 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={verifiedDept} onValueChange={(v) => { if (v) { setVerifiedDept(v); setVerifiedPage(1); } }}>
                <SelectTrigger aria-label="Filter verified projects by department" className="h-9 w-36 rounded-xl bg-white text-xs">
                  <SelectValue>{verifiedDept === 'all' ? 'All Departments' : verifiedDept}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {state.departments.map((d) => (<SelectItem key={d.id} value={d.code}>{d.code}</SelectItem>))}
                </SelectContent>
              </Select>
              <Select value={verifiedCat} onValueChange={(v) => { if (v) { setVerifiedCat(v); setVerifiedPage(1); } }}>
                <SelectTrigger aria-label="Filter verified projects by category" className="h-9 w-36 rounded-xl bg-white text-xs">
                  <SelectValue>{verifiedCat === 'all' ? 'All Categories' : verifiedCat}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((c) => (<SelectItem key={c} value={c}>{c}</SelectItem>))}
                </SelectContent>
              </Select>
              <Select value={verifiedSort} onValueChange={(v) => { if (v) { setVerifiedSort(v as SortOrder); setVerifiedPage(1); } }}>
                <SelectTrigger aria-label="Sort verified projects" className="h-9 w-32 rounded-xl bg-white text-xs">
                  <SelectValue>{verifiedSort === 'latest' ? 'Sort: Latest' : verifiedSort === 'oldest' ? 'Sort: Oldest' : 'Sort: Title'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="latest">Sort: Latest</SelectItem>
                  <SelectItem value="oldest">Sort: Oldest</SelectItem>
                  <SelectItem value="title">Sort: Title</SelectItem>
                </SelectContent>
              </Select>
              {(verifiedTab !== 'All' || verifiedQuery || verifiedDept !== 'all' || verifiedCat !== 'all' || verifiedSort !== 'latest') && (
                <Button type="button" variant="outline" size="sm" onClick={resetVerifiedFilters} className="h-9 gap-1.5 text-xs">
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </Button>
              )}
            </div>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              Showing {filteredVerified.length} verified / reviewed record(s)
            </span>
          </div>

          {paginatedVerified.length === 0 ? (
            <EmptyState
              title="No verified or reviewed projects match"
              description="Approved, rejected, revision-required, and under-review projects will appear here with the verifier admin's name."
              actionLabel="Reset filter"
              onAction={resetVerifiedFilters}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-5">Project</TableHead>
                  <TableHead className="px-4">Student &amp; Dept</TableHead>
                  <TableHead className="px-4">Decision</TableHead>
                  <TableHead className="px-4">Verified / Reviewed By</TableHead>
                  <TableHead className="px-4">Verified On</TableHead>
                  <TableHead className="px-5">Verification Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedVerified.map((rec) => (
                  <TableRow key={rec.project.id}>
                    <TableCell className="px-5 py-3">
                      <a
                        href={`/projects/${rec.project.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/projects/${rec.project.id}`);
                        }}
                        className="font-semibold text-slate-900 transition-colors hover:text-[#1a73e8]"
                      >
                        {rec.project.title}
                      </a>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {rec.project.code} · {rec.project.category}
                      </p>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <p className="font-medium text-slate-900">{rec.project.studentName}</p>
                      <p className="text-[11px] text-slate-500">
                        {rec.project.departmentCode} · {rec.project.studentId}
                      </p>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <StatusTag status={rec.decision} />
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <AvatarMonogram name={rec.verifierName} size="sm" tone="accent" />
                        <div>
                          <p className="font-semibold text-slate-900">{rec.verifierName}</p>
                          <p className="text-[11px] font-medium text-slate-500">
                            {rec.verifierRole}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3 font-mono text-slate-500 tabular-nums">
                      {rec.verifiedAt}
                    </TableCell>
                    <TableCell className="max-w-xs px-5 py-3 text-slate-600">
                      <p className="line-clamp-2">{rec.note || 'Decision recorded.'}</p>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          <Pagination
            page={safeVerifiedPage}
            totalPages={verifiedTotalPages}
            totalItems={filteredVerified.length}
            pageSize={SECTION_PAGE_SIZE}
            itemLabel="verified projects"
            onPageChange={setVerifiedPage}
          />
        </Card>
      </section>

      <ProjectDecisionEmailModal
        project={decisionState?.project ?? null}
        targetStatus={decisionState?.status ?? null}
        onClose={() => setDecisionState(null)}
      />

      <Dialog open={submitModalOpen} onOpenChange={setSubmitModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base">Submit New Project</DialogTitle>
            <DialogDescription className="text-xs">
              Creates a new project submission and automatically generates one linked Project Review ticket (BX-TKT).
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmittingProject(true);
              const res = await createProjectSubmission({
                title: newTitle,
                category: newCategory,
                departmentCode: newDept,
                supervisor: newSupervisor || undefined,
                abstract: newAbstract,
                documentName: newDocName || undefined,
              });
              setSubmittingProject(false);
              if (res.ok) {
                setNewTitle('');
                setNewAbstract('');
                setNewDocName('');
                setSubmitModalOpen(false);
              }
            }}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="proj-title" className="text-xs">
                Project Title <span className="text-rose-600">*</span>
              </Label>
              <Input
                id="proj-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Smart Campus Energy Monitoring"
                required
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="proj-dept" className="text-xs">
                  Department
                </Label>
                <Select value={newDept} onValueChange={(v) => v && setNewDept(v)}>
                  <SelectTrigger id="proj-dept" className="w-full text-xs">
                    <SelectValue>{newDept}</SelectValue>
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
                <Label htmlFor="proj-cat" className="text-xs">
                  Category
                </Label>
                <Input
                  id="proj-cat"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="IoT / Machine Learning / Robotics"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="proj-sup" className="text-xs">
                  Supervisor (optional)
                </Label>
                <Input
                  id="proj-sup"
                  value={newSupervisor}
                  onChange={(e) => setNewSupervisor(e.target.value)}
                  placeholder="Defaults to Department HOD"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="proj-doc" className="text-xs">
                  Document Filename
                </Label>
                <Input
                  id="proj-doc"
                  value={newDocName}
                  onChange={(e) => setNewDocName(e.target.value)}
                  placeholder="Project_Specification.pdf"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-abs" className="text-xs">
                Project Abstract <span className="text-rose-600">*</span>
              </Label>
              <Textarea
                id="proj-abs"
                rows={3}
                value={newAbstract}
                onChange={(e) => setNewAbstract(e.target.value)}
                placeholder="Describe engineering scope, methodology, and deliverables..."
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSubmitModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submittingProject || !newTitle.trim() || !newAbstract.trim()}
                className="text-xs"
              >
                {submittingProject ? 'Submitting…' : 'Submit Project'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
