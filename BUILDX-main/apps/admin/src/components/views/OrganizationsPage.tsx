'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ImagePlus,
  Mail,
  MapPin,
  Network,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {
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
import {
  ORGANIZATION_CATEGORIES,
  validateOrganizationInput,
} from '@/lib/organizations-helpers';
import type { OrganizationRecord, OrganizationStatus } from '@/types/buildx';

export function OrganizationsPage() {
  const router = useRouter();
  const { state, showToast, refreshState } = useBuildX();
  const user = state.currentUser;
  const canManage = user?.role === 'super_admin';
  const canSeeContacts =
    user?.role === 'super_admin' || user?.role === 'admin';

  const [organizations, setOrganizations] = useState<OrganizationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Create Organization Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [formState, setFormState] = useState({
    name: '',
    code: '',
    tagline: '',
    description: '',
    category: 'Developer Community',
    departmentScope: 'All Engineering Branches',
    facultyAdvisor: '',
    contactEmail: '',
    contactPhone: '',
    location: '',
    foundedYear: String(new Date().getFullYear()),
    status: 'Active' as OrganizationStatus,
    bannerUrl: '',
    bannerFileName: '',
  });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/organizations', { cache: 'no-store' });
        if (cancelled) return;
        if (res.ok) {
          const data = (await res.json()) as {
            organizations?: OrganizationRecord[];
          };
          if (!cancelled) {
            setOrganizations(data.organizations ?? []);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const categoriesList = useMemo(() => {
    const set = new Set<string>(ORGANIZATION_CATEGORIES);
    for (const org of organizations) {
      if (org.category) set.add(org.category);
    }
    return Array.from(set);
  }, [organizations]);

  const filteredOrganizations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return organizations.filter((org) => {
      if (categoryFilter !== 'ALL' && org.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && org.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        org.name.toLowerCase().includes(q) ||
        org.code.toLowerCase().includes(q) ||
        org.category.toLowerCase().includes(q) ||
        org.tagline.toLowerCase().includes(q) ||
        org.facultyAdvisor.toLowerCase().includes(q) ||
        org.departmentScope.toLowerCase().includes(q)
      );
    });
  }, [organizations, search, categoryFilter, statusFilter]);

  const summary = useMemo(() => {
    let activeCount = 0;
    let totalPeople = 0;
    let totalEvents = 0;
    for (const org of organizations) {
      if (org.status === 'Active' || org.status === 'Recruiting') activeCount += 1;
      totalPeople += org.membersCount ?? 0;
      totalEvents += org.eventsCount ?? 0;
    }
    return {
      total: organizations.length,
      activeCount,
      totalPeople,
      totalEvents,
    };
  }, [organizations]);

  const resetForm = () => {
    setFormState({
      name: '',
      code: '',
      tagline: '',
      description: '',
      category: 'Developer Community',
      departmentScope: 'All Engineering Branches',
      facultyAdvisor: '',
      contactEmail: '',
      contactPhone: '',
      location: '',
      foundedYear: String(new Date().getFullYear()),
      status: 'Active',
      bannerUrl: '',
      bannerFileName: '',
    });
    setFormErrors({});
  };

  const handleUploadBanner = async (file: File) => {
    setUploadingBanner(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/organizations/banner', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as {
        bannerUrl?: string;
        fileName?: string;
        error?: string;
      };
      if (!res.ok || !data.bannerUrl) {
        showToast(data.error ?? 'Failed to upload organization banner.', 'error');
        return;
      }
      setFormState((prev) => ({
        ...prev,
        bannerUrl: data.bannerUrl ?? '',
        bannerFileName: data.fileName ?? file.name,
      }));
      showToast('Organization banner uploaded cleanly.', 'success');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleCreateOrganization = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateOrganizationInput({
      name: formState.name,
      code: formState.code,
      tagline: formState.tagline,
      description: formState.description,
      category: formState.category,
      departmentScope: formState.departmentScope,
      facultyAdvisor: formState.facultyAdvisor,
      contactEmail: formState.contactEmail,
      contactPhone: formState.contactPhone,
      location: formState.location,
      foundedYear: Number(formState.foundedYear),
      status: formState.status,
    });
    if (!check.valid) {
      setFormErrors(check.errors);
      showToast(
        Object.values(check.errors)[0] ?? 'Please fill in all required organization details.',
        'error',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/organizations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formState,
          foundedYear: Number(formState.foundedYear),
        }),
      });
      const data = (await res.json()) as {
        organization?: OrganizationRecord;
        error?: string;
      };
      if (!res.ok || !data.organization) {
        showToast(data.error ?? 'Failed to create organization.', 'error');
        return;
      }

      setOrganizations((prev) => [data.organization!, ...prev]);
      showToast(`${data.organization.name} created successfully.`, 'success');
      setCreateOpen(false);
      resetForm();
      await refreshState();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title="Organizations & Technical Clubs"
        description="Manage campus developer chapters, hierarchical leadership (Main Lead, Co-Lead, Domain Leads), dynamic custom domains, executive teams, approval workflows, and organization-linked events."
        icon={Network}
        illustrationSrc="/assets/campus_building_wide.png"
        actions={
          canManage ? (
            <Button
              type="button"
              onClick={() => {
                resetForm();
                setCreateOpen(true);
              }}
              className="gap-1.5 text-xs shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Organization
            </Button>
          ) : undefined
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryStatCard
          label="Total Organizations"
          value={summary.total}
          icon={Network}
          tone="blue"
          active={statusFilter === 'ALL'}
          onClick={() => setStatusFilter('ALL')}
        />
        <SummaryStatCard
          label="Active Chapters"
          value={summary.activeCount}
          icon={CheckCircle2}
          tone="emerald"
          active={statusFilter === 'Active'}
          onClick={() =>
            setStatusFilter((s) => (s === 'Active' ? 'ALL' : 'Active'))
          }
        />
        <SummaryStatCard
          label="Leads & Executive Team"
          value={summary.totalPeople}
          icon={Users}
          tone="indigo"
        />
        <SummaryStatCard
          label="Hosted Club Events"
          value={summary.totalEvents}
          icon={CalendarDays}
          tone="slate"
        />
      </div>

      {/* Filters */}
      <Card className="border-slate-200/80 shadow-xs">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              <div className="relative min-w-[230px] flex-1 max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search GDG, MLSC, AWS, GFG, GitHub, advisor…"
                  className="h-9 pl-8 text-xs"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by organization category"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              >
                <option value="ALL">All Categories</option>
                {categoriesList.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by organization status"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Recruiting">Recruiting</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <p className="text-xs text-slate-500 tabular-nums">
              Showing{' '}
              <span className="font-semibold text-slate-800">
                {filteredOrganizations.length}
              </span>{' '}
              organization(s)
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Organization Cards Grid */}
      {loading ? (
        <Card className="border-slate-200/80 p-10 text-center text-xs text-slate-500">
          Loading BuildX campus organizations…
        </Card>
      ) : filteredOrganizations.length === 0 ? (
        <Card className="border-slate-200/80">
          <EmptyState
            title="No organizations match your search"
            description="Try clearing a filter or create a new campus organization or technical chapter."
            actionLabel={canManage ? 'Create Organization' : undefined}
            onAction={
              canManage
                ? () => {
                    resetForm();
                    setCreateOpen(true);
                  }
                : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredOrganizations.map((org) => (
            <Card
              key={org.id}
              className="group flex flex-col justify-between overflow-hidden border-slate-200/80 bg-white shadow-xs transition-all hover:border-blue-300/80 hover:shadow-md"
            >
              {/* Banner Cover */}
              <div
                onClick={() => router.push(`/organizations/${org.id}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    router.push(`/organizations/${org.id}`);
                  }
                }}
                className="relative h-36 w-full cursor-pointer overflow-hidden border-b border-slate-100 bg-[#eef5ff]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={org.bannerUrl || '/assets/campus_building_wide.png'}
                  alt={`${org.name} banner`}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-900/60 via-slate-900/20 to-transparent" />
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-md border border-blue-200/90 bg-white/95 px-2 py-0.5 font-mono text-[11px] font-bold text-[#1d4ed8] shadow-xs">
                    {org.code}
                  </span>
                  <StatusTag status={org.status} />
                </div>
                <span className="absolute bottom-2.5 left-3 rounded-md bg-slate-900/65 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                  {org.category}
                </span>
              </div>

              <CardContent className="flex flex-1 flex-col justify-between space-y-4 p-4">
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => router.push(`/organizations/${org.id}`)}
                    className="text-left font-display text-[15px] font-bold tracking-tight text-slate-900 transition-colors group-hover:text-[#1a73e8] hover:underline cursor-pointer"
                  >
                    {org.name}
                  </button>
                  <p className="text-xs leading-relaxed text-slate-500 line-clamp-2">
                    {org.tagline || org.description}
                  </p>

                  <div className="space-y-1 pt-1 text-[11px] text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">
                        Scope: {org.departmentScope} · Advisor: {org.facultyAdvisor}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{org.location}</span>
                    </div>
                    <div className="flex items-center gap-3 pt-0.5">
                      <span className="inline-flex items-center gap-1 truncate">
                        <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                        <span className="truncate">{org.contactEmail}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0 font-mono">
                        <Phone className="h-3 w-3 shrink-0 text-slate-400" />
                        {canSeeContacts
                          ? org.contactPhone || 'Not provided'
                          : 'Restricted'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-100 pt-3">
                  {/* Metrics row */}
                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-blue-100/80 bg-[#f8faff] px-2.5 py-2 text-center">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                        Leads
                      </p>
                      <p className="text-sm font-bold text-[#1d4ed8] tabular-nums">
                        {org.leadsCount ?? 0}
                      </p>
                    </div>
                    <div className="border-x border-blue-100">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                        Executives
                      </p>
                      <p className="text-sm font-bold text-slate-900 tabular-nums">
                        {org.executivesCount ?? org.studentsCount ?? 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                        Events
                      </p>
                      <p className="text-sm font-bold text-slate-900 tabular-nums">
                        {org.eventsCount ?? 0}
                      </p>
                    </div>
                  </div>
                  {(org.pendingSubmissionsCount ?? 0) > 0 && (
                    <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200/80 rounded-md px-2 py-1 text-center">
                      {org.pendingSubmissionsCount} Pending Approval(s)
                    </p>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => router.push(`/organizations/${org.id}`)}
                    className="h-8 w-full justify-between text-xs font-semibold text-[#1d4ed8] border-blue-200/80 bg-[#eef5ff]/70 hover:bg-[#e6f0ff]"
                  >
                    <span>Open Organization</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Organization Dialog */}
      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Network className="h-4 w-4 text-[#1a73e8]" />
              Create Organization
            </DialogTitle>
            <DialogDescription className="text-xs">
              Register a new student organization or technical club with its banner picture, leadership contact info, and department eligibility scope.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateOrganization} className="space-y-4 text-xs" noValidate>
            {/* Picture Banner Uploader */}
            <div className="space-y-2 rounded-xl border border-blue-200/70 bg-[#f8faff] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Label className="text-xs font-semibold text-slate-800">
                    Organization Picture Banner
                  </Label>
                  <p className="text-[11px] text-slate-500">
                    Upload a PNG, JPG, or WEBP banner image displayed on the club card and organization header.
                  </p>
                </div>
                <input
                  ref={bannerInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUploadBanner(file);
                    e.target.value = '';
                  }}
                />
                <div className="flex items-center gap-2">
                  {formState.bannerUrl && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setFormState((f) => ({
                          ...f,
                          bannerUrl: '',
                          bannerFileName: '',
                        }))
                      }
                      className="h-8 gap-1 text-xs text-rose-600 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={uploadingBanner}
                    onClick={() => bannerInputRef.current?.click()}
                    className="h-8 gap-1.5 bg-white text-xs"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-[#1a73e8]" />
                    {uploadingBanner
                      ? 'Uploading…'
                      : formState.bannerFileName || 'Upload Picture Banner'}
                  </Button>
                </div>
              </div>
              {formState.bannerUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={formState.bannerUrl}
                  alt="Organization banner preview"
                  className="mt-2 h-36 w-full rounded-lg border border-slate-200 object-cover"
                />
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="org-name" className="text-xs">
                  Organization Name <span className="text-rose-600">*</span>
                </Label>
                <Input
                  id="org-name"
                  value={formState.name}
                  onChange={(e) => {
                    setFormState((f) => ({ ...f, name: e.target.value }));
                    if (formErrors.name) setFormErrors((er) => ({ ...er, name: '' }));
                  }}
                  placeholder="e.g. Google Developer Groups"
                />
                {formErrors.name && (
                  <p className="text-[11px] font-medium text-rose-600">
                    {formErrors.name}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="org-code" className="text-xs">
                  Short Code <span className="text-rose-600">*</span>
                </Label>
                <Input
                  id="org-code"
                  value={formState.code}
                  onChange={(e) => {
                    setFormState((f) => ({
                      ...f,
                      code: e.target.value.toUpperCase(),
                    }));
                    if (formErrors.code) setFormErrors((er) => ({ ...er, code: '' }));
                  }}
                  placeholder="e.g. GDG"
                  className="font-mono uppercase"
                />
                {formErrors.code && (
                  <p className="text-[11px] font-medium text-rose-600">
                    {formErrors.code}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="org-category" className="text-xs">
                  Category <span className="text-rose-600">*</span>
                </Label>
                <select
                  id="org-category"
                  value={formState.category}
                  onChange={(e) =>
                    setFormState((f) => ({ ...f, category: e.target.value }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                >
                  {ORGANIZATION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="org-status" className="text-xs">
                  Status
                </Label>
                <select
                  id="org-status"
                  value={formState.status}
                  onChange={(e) =>
                    setFormState((f) => ({
                      ...f,
                      status: e.target.value as OrganizationStatus,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                >
                  <option value="Active">Active</option>
                  <option value="Recruiting">Recruiting</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="org-founded" className="text-xs">
                  Founded Year
                </Label>
                <Input
                  id="org-founded"
                  type="number"
                  value={formState.foundedYear}
                  onChange={(e) =>
                    setFormState((f) => ({ ...f, foundedYear: e.target.value }))
                  }
                />
                {formErrors.foundedYear && (
                  <p className="text-[11px] font-medium text-rose-600">
                    {formErrors.foundedYear}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="org-tagline" className="text-xs">
                Tagline
              </Label>
              <Input
                id="org-tagline"
                value={formState.tagline}
                onChange={(e) =>
                  setFormState((f) => ({ ...f, tagline: e.target.value }))
                }
                placeholder="One-line summary of the club focus & mission"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="org-description" className="text-xs">
                Organization Description <span className="text-rose-600">*</span>
              </Label>
              <Textarea
                id="org-description"
                rows={3}
                value={formState.description}
                onChange={(e) => {
                  setFormState((f) => ({ ...f, description: e.target.value }));
                  if (formErrors.description) {
                    setFormErrors((er) => ({ ...er, description: '' }));
                  }
                }}
                placeholder="Describe the organization's objectives, activities, workshops, and community goals..."
              />
              {formErrors.description && (
                <p className="text-[11px] font-medium text-rose-600">
                  {formErrors.description}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="org-scope" className="text-xs">
                  Department Scope
                </Label>
                <Input
                  id="org-scope"
                  value={formState.departmentScope}
                  onChange={(e) =>
                    setFormState((f) => ({ ...f, departmentScope: e.target.value }))
                  }
                  placeholder="e.g. All Engineering Branches"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="org-advisor" className="text-xs">
                  Faculty Advisor
                </Label>
                <Input
                  id="org-advisor"
                  value={formState.facultyAdvisor}
                  onChange={(e) =>
                    setFormState((f) => ({ ...f, facultyAdvisor: e.target.value }))
                  }
                  placeholder="e.g. Dr. Harishankar"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="org-email" className="text-xs">
                  Contact Email <span className="text-rose-600">*</span>
                </Label>
                <Input
                  id="org-email"
                  type="email"
                  value={formState.contactEmail}
                  onChange={(e) => {
                    setFormState((f) => ({ ...f, contactEmail: e.target.value }));
                    if (formErrors.contactEmail) {
                      setFormErrors((er) => ({ ...er, contactEmail: '' }));
                    }
                  }}
                  placeholder="club@buildx.edu"
                />
                {formErrors.contactEmail && (
                  <p className="text-[11px] font-medium text-rose-600">
                    {formErrors.contactEmail}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="org-phone" className="text-xs">
                  Contact Phone <span className="text-rose-600">*</span>
                </Label>
                <Input
                  id="org-phone"
                  type="tel"
                  value={formState.contactPhone}
                  onChange={(e) => {
                    setFormState((f) => ({ ...f, contactPhone: e.target.value }));
                    if (formErrors.contactPhone) {
                      setFormErrors((er) => ({ ...er, contactPhone: '' }));
                    }
                  }}
                  placeholder="+91 98450 21109"
                />
                {formErrors.contactPhone && (
                  <p className="text-[11px] font-medium text-rose-600">
                    {formErrors.contactPhone}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="org-location" className="text-xs">
                  Campus Location
                </Label>
                <Input
                  id="org-location"
                  value={formState.location}
                  onChange={(e) =>
                    setFormState((f) => ({ ...f, location: e.target.value }))
                  }
                  placeholder="e.g. Innovation Hub, Room 202"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="gap-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" />
                {submitting ? 'Creating…' : 'Create Organization'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
