'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  History,
  ImagePlus,
  Layers,
  Mail,
  MapPin,
  Network,
  Pencil,
  Phone,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  EXECUTIVE_DESIGNATION_EXAMPLES,
  ORGANIZATION_CATEGORIES,
  ORGANIZATION_LEADERSHIP_ROLES,
  validateOrganizationMemberInput,
} from '@/lib/organizations-helpers';
import type {
  OrganizationDetailBundle,
  OrganizationDomain,
  OrganizationLeadershipRole,
  OrganizationMember,
  OrganizationStatus,
  OrganizationSubmission,
} from '@/types/buildx';

type OrgDetailTab = 'leads' | 'executives' | 'events' | 'approvals' | 'email';

export function OrganizationDetailPage({
  organizationId,
}: {
  organizationId: string;
}) {
  const router = useRouter();
  const { state, showToast, refreshState } = useBuildX();
  const currentUser = state.currentUser;
  const isSuperAdmin = currentUser?.role === 'super_admin';
  const canSeeContacts =
    currentUser?.role === 'super_admin' || currentUser?.role === 'admin';
  const isOrgLead =
    currentUser?.role === 'organization_lead' &&
    currentUser.organizationId === organizationId;
  const canSubmitOrEdit = isSuperAdmin || isOrgLead;
  const canCreateEvents = isSuperAdmin || isOrgLead;

  const [bundle, setBundle] = useState<OrganizationDetailBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [activeTab, setActiveTab] = useState<OrgDetailTab>('leads');

  // Filters for Executive Members
  const [execSearch, setExecSearch] = useState('');
  const [execDomainFilter, setExecDomainFilter] = useState('ALL');
  const [execYearFilter, setExecYearFilter] = useState('ALL');
  const [execDesigFilter, setExecDesigFilter] = useState('ALL');
  const [execApprovalFilter, setExecApprovalFilter] = useState('ALL');

  // Filters for Events
  const [eventStatusFilter, setEventStatusFilter] = useState('ALL');

  // Selected member details drawer/modal
  const [selectedPerson, setSelectedPerson] = useState<OrganizationMember | null>(null);

  // Domain dialog
  const [domainDialogOpen, setDomainDialogOpen] = useState(false);
  const [editingDomain, setEditingDomain] = useState<OrganizationDomain | null>(null);
  const [domainForm, setDomainForm] = useState({
    name: '',
    description: '',
    status: 'Active' as 'Active' | 'Inactive',
    leadMemberId: '',
  });
  const [savingDomain, setSavingDomain] = useState(false);

  // Add / Edit Member dialog
  const [memberDialogOpen, setMemberDialogOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<OrganizationMember | null>(null);
  const [pickedMemberHint, setPickedMemberHint] = useState<string | null>(null);
  const [memberForm, setMemberForm] = useState({
    name: '',
    email: '',
    phone: '',
    leadershipRole: 'Executive Member' as OrganizationLeadershipRole,
    designation: 'Technical Executive',
    domainId: '',
    linkedinUrl: '',
    studentId: '',
    departmentCode: 'CSE',
    academicYear: 3 as 1 | 2 | 3 | 4,
    bio: '',
    status: 'Active' as 'Active' | 'Inactive',
  });
  const [memberErrors, setMemberErrors] = useState<Record<string, string>>({});
  const [savingMember, setSavingMember] = useState(false);

  // Edit Organization Modal
  const [editOrgOpen, setEditOrgOpen] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const [editOrgForm, setEditOrgForm] = useState({
    name: '',
    code: '',
    tagline: '',
    description: '',
    category: 'Developer Community',
    departmentScope: '',
    facultyAdvisor: '',
    contactEmail: '',
    contactPhone: '',
    location: '',
    foundedYear: 2024,
    status: 'Active' as OrganizationStatus,
    bannerUrl: '',
    bannerFileName: '',
  });
  const [savingOrg, setSavingOrg] = useState(false);

  // Submission Reject Modal
  const [rejectTarget, setRejectTarget] = useState<OrganizationSubmission | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [reviewingSubId, setReviewingSubId] = useState<string | null>(null);

  // Inviting lead spinner
  const [invitingMemberId, setInvitingMemberId] = useState<string | null>(null);
  const [lastActivationNote, setLastActivationNote] = useState<string | null>(null);

  // Official Email Composer state
  const [emailTargetGroup, setEmailTargetGroup] = useState<
    | 'main_lead'
    | 'co_lead'
    | 'domain_leads_all'
    | 'domain_leads_selected'
    | 'executives_all'
    | 'executives_selected'
    | 'custom_selection'
  >('domain_leads_all');
  const [selectedEmailMemberIds, setSelectedEmailMemberIds] = useState<string[]>([]);
  const [emailDomainFilter, setEmailDomainFilter] = useState('ALL');
  const [emailYearFilter, setEmailYearFilter] = useState('ALL');
  const [emailDesigFilter, setEmailDesigFilter] = useState('ALL');
  const [allowPendingOverride, setAllowPendingOverride] = useState(false);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [sendingOfficialEmail, setSendingOfficialEmail] = useState(false);
  const [emailConfirmOpen, setEmailConfirmOpen] = useState(false);

  const fetchBundle = useCallback(async () => {
    setLoading(true);
    setForbidden(false);
    try {
      const res = await fetch(`/api/organizations/${encodeURIComponent(organizationId)}`, {
        cache: 'no-store',
      });
      if (res.status === 403) {
        setForbidden(true);
        setBundle(null);
        return;
      }
      if (!res.ok) {
        setBundle(null);
        return;
      }
      const data = (await res.json()) as OrganizationDetailBundle;
      setBundle(data);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    let active = true;
    fetch(`/api/organizations/${encodeURIComponent(organizationId)}`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 403) {
          setForbidden(true);
          setBundle(null);
          return;
        }
        if (!res.ok) {
          setBundle(null);
          return;
        }
        const data = (await res.json()) as OrganizationDetailBundle;
        if (active) {
          setForbidden(false);
          setBundle(data);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  const organization = bundle?.organization ?? null;
  const members = useMemo(() => bundle?.members ?? [], [bundle]);
  const leads = useMemo(() => bundle?.leads ?? [], [bundle]);
  const executives = useMemo(() => bundle?.executives ?? [], [bundle]);
  const domains = useMemo(() => bundle?.domains ?? [], [bundle]);
  const submissions = useMemo(() => bundle?.submissions ?? [], [bundle]);
  const activities = useMemo(() => bundle?.activities ?? [], [bundle]);
  const events = useMemo(() => bundle?.events ?? [], [bundle]);

  const approvedLeads = useMemo(
    () => leads.filter((l) => l.approvalStatus === 'Approved' && l.status !== 'Removed'),
    [leads],
  );
  const mainLead = approvedLeads.find((l) => l.leadershipRole === 'Main Lead') ?? null;
  const coLead = approvedLeads.find((l) => l.leadershipRole === 'Co-Lead') ?? null;
  const domainLeads = approvedLeads.filter((l) => l.leadershipRole === 'Domain Lead');
  const pendingSubmissions = useMemo(
    () => submissions.filter((s) => s.status === 'Pending Approval'),
    [submissions],
  );

  const uniqueDesignations = useMemo(() => {
    const set = new Set<string>();
    for (const m of executives) {
      if (m.designation || m.roleTitle) set.add(m.designation ?? m.roleTitle);
    }
    return [...set].sort();
  }, [executives]);

  const filteredExecutives = useMemo(() => {
    const q = execSearch.trim().toLowerCase();
    return executives.filter((m) => {
      if (m.status === 'Removed') return false;
      if (execDomainFilter !== 'ALL' && m.domainId !== execDomainFilter) return false;
      if (execYearFilter !== 'ALL' && String(m.academicYear ?? '') !== execYearFilter) {
        return false;
      }
      if (
        execDesigFilter !== 'ALL' &&
        (m.designation ?? m.roleTitle) !== execDesigFilter
      ) {
        return false;
      }
      if (execApprovalFilter === 'Inactive') {
        if (m.status !== 'Inactive') return false;
      } else if (execApprovalFilter !== 'ALL' && m.approvalStatus !== execApprovalFilter) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.studentId ?? '').toLowerCase().includes(q) ||
        (m.designation ?? m.roleTitle).toLowerCase().includes(q) ||
        (m.domainName ?? '').toLowerCase().includes(q)
      );
    });
  }, [
    executives,
    execSearch,
    execDomainFilter,
    execYearFilter,
    execDesigFilter,
    execApprovalFilter,
  ]);

  const filteredEvents = useMemo(() => {
    if (eventStatusFilter === 'ALL') return events;
    const today = new Date().toISOString().slice(0, 10);
    if (eventStatusFilter === 'Upcoming') {
      return events.filter(
        (e) => (e.status === 'Published' || e.status === 'Ongoing') && e.eventDate >= today,
      );
    }
    return events.filter((e) => e.status === eventStatusFilter);
  }, [events, eventStatusFilter]);

  const officialEmailTemplates = useMemo(() => {
    const orgTemplates = state.emailTemplates.filter((t) => t.category === 'Official Organization');
    return orgTemplates.length > 0 ? orgTemplates : state.emailTemplates;
  }, [state.emailTemplates]);

  const emailMatchingRecipients = useMemo(() => {
    const selectedSet = new Set(selectedEmailMemberIds);
    return members.filter((m) => {
      if (m.status === 'Removed') return false;
      if (!allowPendingOverride && m.approvalStatus !== 'Approved') return false;
      let matchGroup = false;
      switch (emailTargetGroup) {
        case 'main_lead':
          matchGroup = m.leadershipRole === 'Main Lead';
          break;
        case 'co_lead':
          matchGroup = m.leadershipRole === 'Co-Lead';
          break;
        case 'domain_leads_all':
          matchGroup = m.leadershipRole === 'Domain Lead';
          break;
        case 'domain_leads_selected':
          matchGroup = m.leadershipRole === 'Domain Lead' && selectedSet.has(m.id);
          break;
        case 'executives_all':
          matchGroup = m.leadershipRole === 'Executive Member';
          break;
        case 'executives_selected':
        case 'custom_selection':
          matchGroup = selectedSet.has(m.id);
          break;
      }
      if (!matchGroup) return false;
      if (emailDomainFilter !== 'ALL' && m.domainId !== emailDomainFilter) return false;
      if (emailYearFilter !== 'ALL' && String(m.academicYear ?? '') !== emailYearFilter) {
        return false;
      }
      if (
        emailDesigFilter !== 'ALL' &&
        (m.designation ?? m.roleTitle) !== emailDesigFilter
      ) {
        return false;
      }
      return true;
    });
  }, [
    members,
    emailTargetGroup,
    selectedEmailMemberIds,
    emailDomainFilter,
    emailYearFilter,
    emailDesigFilter,
    allowPendingOverride,
  ]);

  const openEditOrg = () => {
    if (!organization) return;
    setEditOrgForm({
      name: organization.name,
      code: organization.code,
      tagline: organization.tagline,
      description: organization.description,
      category: organization.category,
      departmentScope: organization.departmentScope,
      facultyAdvisor: organization.facultyAdvisor,
      contactEmail: organization.contactEmail,
      contactPhone: organization.contactPhone ?? '',
      location: organization.location,
      foundedYear: organization.foundedYear,
      status: organization.status,
      bannerUrl: organization.bannerUrl ?? '',
      bannerFileName: organization.bannerFileName ?? '',
    });
    setEditOrgOpen(true);
  };

  const handleBannerUpload = async (file: File) => {
    setUploadingBanner(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/organizations/banner', { method: 'POST', body: fd });
      const data = (await res.json()) as {
        bannerUrl?: string;
        fileName?: string;
        error?: string;
      };
      if (!res.ok || !data.bannerUrl) {
        showToast(data.error ?? 'Failed to upload banner.', 'error');
        return;
      }
      setEditOrgForm((f) => ({
        ...f,
        bannerUrl: data.bannerUrl ?? '',
        bannerFileName: data.fileName ?? file.name,
      }));
      showToast('Banner uploaded cleanly.');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOrg(true);
    try {
      const res = await fetch(`/api/organizations/${encodeURIComponent(organizationId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_org',
          patch: {
            ...editOrgForm,
            ...(canSeeContacts ? {} : { contactPhone: undefined }),
          },
        }),
      });
      const data = (await res.json()) as {
        bundle?: OrganizationDetailBundle;
        submission?: OrganizationSubmission;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to update organization.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      setEditOrgOpen(false);
      showToast(
        data.submission
          ? 'Profile changes submitted for Super Admin approval.'
          : 'Organization details updated.',
        'success',
      );
      await refreshState();
    } finally {
      setSavingOrg(false);
    }
  };

  const openAddDomain = () => {
    setEditingDomain(null);
    setDomainForm({ name: '', description: '', status: 'Active', leadMemberId: '' });
    setDomainDialogOpen(true);
  };

  const openEditDomain = (dom: OrganizationDomain) => {
    setEditingDomain(dom);
    setDomainForm({
      name: dom.name,
      description: dom.description,
      status: dom.status,
      leadMemberId: dom.leadMemberId ?? '',
    });
    setDomainDialogOpen(true);
  };

  const handleSaveDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainForm.name.trim()) {
      showToast('Domain name is required.', 'error');
      return;
    }
    setSavingDomain(true);
    try {
      const res = await fetch(
        `/api/organizations/${encodeURIComponent(organizationId)}/domains`,
        {
          method: editingDomain ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            editingDomain
              ? {
                  domainId: editingDomain.id,
                  name: domainForm.name.trim(),
                  description: domainForm.description.trim(),
                  status: domainForm.status,
                  leadMemberId: domainForm.leadMemberId || null,
                }
              : {
                  name: domainForm.name.trim(),
                  description: domainForm.description.trim(),
                  status: domainForm.status,
                  leadMemberId: domainForm.leadMemberId || undefined,
                },
          ),
        },
      );
      const data = (await res.json()) as {
        bundle?: OrganizationDetailBundle;
        submission?: OrganizationSubmission;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to save domain.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      setDomainDialogOpen(false);
      showToast(
        data.submission
          ? 'Domain proposal submitted for Super Admin approval.'
          : editingDomain
            ? 'Domain updated successfully.'
            : 'Domain created successfully.',
        'success',
      );
    } finally {
      setSavingDomain(false);
    }
  };

  const openAddMember = (defaultRole: OrganizationLeadershipRole = 'Executive Member') => {
    setEditingMember(null);
    setPickedMemberHint(null);
    setMemberForm({
      name: '',
      email: '',
      phone: '',
      leadershipRole: defaultRole,
      designation:
        defaultRole === 'Executive Member' ? 'Technical Executive' : defaultRole,
      domainId: domains[0]?.id ?? '',
      linkedinUrl: '',
      studentId: '',
      departmentCode: state.departments[0]?.code ?? 'CSE',
      academicYear: 3,
      bio: '',
      status: 'Active',
    });
    setMemberErrors({});
    setMemberDialogOpen(true);
  };

  const openEditMember = (mem: OrganizationMember) => {
    setEditingMember(mem);
    setPickedMemberHint(null);
    setMemberForm({
      name: mem.name,
      email: mem.email,
      phone: mem.phone ?? '',
      leadershipRole: mem.leadershipRole,
      designation: mem.designation ?? mem.roleTitle,
      domainId: mem.domainId ?? '',
      linkedinUrl: mem.linkedinUrl ?? '',
      studentId: mem.studentId ?? '',
      departmentCode: mem.departmentCode,
      academicYear: mem.academicYear ?? 3,
      bio: mem.bio ?? '',
      status: mem.status === 'Inactive' ? 'Inactive' : 'Active',
    });
    setMemberErrors({});
    setMemberDialogOpen(true);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateOrganizationMemberInput({
      name: memberForm.name,
      email: memberForm.email,
      phone: memberForm.phone,
      leadershipRole: memberForm.leadershipRole,
      designation: memberForm.designation,
      departmentCode: memberForm.departmentCode,
      linkedinUrl: memberForm.linkedinUrl,
      academicYear: memberForm.academicYear,
    });
    if (!validation.valid) {
      setMemberErrors(validation.errors);
      return;
    }

    setSavingMember(true);
    try {
      const payload = editingMember
        ? {
            action: 'update_member',
            memberId: editingMember.id,
            patch: {
              ...memberForm,
              ...(canSeeContacts ? {} : { phone: undefined }),
            },
          }
        : {
            ...memberForm,
            phone: canSeeContacts ? memberForm.phone : undefined,
          };

      const res = await fetch(`/api/organizations/${encodeURIComponent(organizationId)}`, {
        method: editingMember ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        bundle?: OrganizationDetailBundle;
        submission?: OrganizationSubmission;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to save member.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      setMemberDialogOpen(false);
      showToast(
        data.submission
          ? 'Change submitted to Super Admin approval queue.'
          : editingMember
            ? 'Member record updated.'
            : 'Member added to official roster.',
        'success',
      );
      await refreshState();
    } finally {
      setSavingMember(false);
    }
  };

  const handleRemoveMember = async (mem: OrganizationMember) => {
    const res = await fetch(
      `/api/organizations/${encodeURIComponent(organizationId)}?memberId=${encodeURIComponent(mem.id)}`,
      { method: 'DELETE' },
    );
    const data = (await res.json()) as {
      bundle?: OrganizationDetailBundle;
      submission?: OrganizationSubmission;
      error?: string;
    };
    if (!res.ok) {
      showToast(data.error ?? 'Failed to process member removal.', 'error');
      return;
    }
    if (data.bundle) setBundle(data.bundle);
    showToast(
      data.submission
        ? `Removal request for ${mem.name} submitted for Super Admin approval.`
        : `Removed ${mem.name}.`,
    );
    if (selectedPerson?.id === mem.id) setSelectedPerson(null);
    await refreshState();
  };

  const handleInviteLead = async (mem: OrganizationMember) => {
    setInvitingMemberId(mem.id);
    setLastActivationNote(null);
    try {
      const res = await fetch(
        `/api/organizations/${encodeURIComponent(organizationId)}/invitations`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ memberId: mem.id }),
        },
      );
      const data = (await res.json()) as {
        bundle?: OrganizationDetailBundle;
        activationUrl?: string;
        emailNote?: string;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to send invitation.', 'error');
        return;
      }
      if (data.bundle) setBundle(data.bundle);
      if (data.activationUrl) {
        setLastActivationNote(`Activation link issued for ${mem.email}: ${data.activationUrl}`);
      }
      showToast(data.emailNote ?? `Sent secure activation invitation to ${mem.email}.`, 'success');
    } finally {
      setInvitingMemberId(null);
    }
  };

  const handleReviewSubmission = async (
    sub: OrganizationSubmission,
    decision: 'Approved' | 'Rejected',
    reason?: string,
  ) => {
    setReviewingSubId(sub.id);
    try {
      const res = await fetch('/api/organizations/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: sub.id,
          decision,
          reason,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Review decision failed.', 'error');
        return;
      }
      showToast(`Submission ${decision.toLowerCase()}.`, decision === 'Approved' ? 'success' : 'info');
      setRejectTarget(null);
      setRejectReason('');
      await fetchBundle();
      await refreshState();
    } finally {
      setReviewingSubId(null);
    }
  };

  const handleSendOfficialEmails = async () => {
    setSendingOfficialEmail(true);
    try {
      const res = await fetch(
        `/api/organizations/${encodeURIComponent(organizationId)}/email`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetGroup: emailTargetGroup,
            selectedMemberIds: selectedEmailMemberIds,
            domainId: emailDomainFilter,
            academicYear: emailYearFilter === 'ALL' ? undefined : Number(emailYearFilter),
            designation: emailDesigFilter,
            allowPendingOverride,
            subject: emailSubject,
            body: emailBody,
          }),
        },
      );
      const data = (await res.json()) as {
        totalRecipients?: number;
        sentCount?: number;
        failedCount?: number;
        note?: string;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to dispatch official emails.', 'error');
        return;
      }
      showToast(
        data.note ??
          `Official communication processed for ${data.totalRecipients ?? 0} recipient(s).`,
        'success',
      );
      setEmailConfirmOpen(false);
      await fetchBundle();
      await refreshState();
    } finally {
      setSendingOfficialEmail(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-10 text-center text-xs text-slate-500">
        Loading organization management workspace...
      </Card>
    );
  }

  if (forbidden) {
    return (
      <Card className="border-rose-200 bg-rose-50/50 p-10 text-center space-y-3">
        <p className="text-sm font-bold text-slate-900">Organization Access Restricted</p>
        <p className="text-xs text-slate-600">
          Your role is scoped strictly to your assigned organization. You cannot access other chapters.
        </p>
        <Button type="button" size="sm" onClick={() => router.push('/')}>
          Back to My Workspace
        </Button>
      </Card>
    );
  }

  if (!organization) {
    return (
      <Card className="p-10 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-800">Organization not found.</p>
        <Button type="button" size="sm" onClick={() => router.push('/organizations')}>
          Back to Organizations
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <button
          type="button"
          onClick={() => router.push(isOrgLead ? '/' : '/organizations')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {isOrgLead ? 'Back to Lead Dashboard' : 'Back to Organizations'}
        </button>
      </div>

      <PageHeroBanner
        title={`${organization.name} (${organization.code})`}
        description={`${organization.tagline || organization.description} · Domain Scope: ${organization.departmentScope} · Advisor: ${organization.facultyAdvisor || 'TBD'}`}
        icon={Network}
        illustrationSrc="/assets/campus_building_wide.png"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canSubmitOrEdit && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={openEditOrg}
                className="gap-1.5 bg-white text-xs"
              >
                <Pencil className="h-3.5 w-3.5" />
                {isSuperAdmin ? 'Edit Profile' : 'Submit Profile Update'}
              </Button>
            )}
            {canCreateEvents && (
              <Button
                type="button"
                size="sm"
                onClick={() => router.push(`/events/new?org=${organization.id}`)}
                className="gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Host Org Event
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-5">
        <SummaryStatCard
          label="Leadership Team"
          value={approvedLeads.length}
          icon={Crown}
          tone="blue"
          active={activeTab === 'leads'}
          onClick={() => setActiveTab('leads')}
        />
        <SummaryStatCard
          label="Active Domains"
          value={domains.filter((d) => d.status === 'Active' && d.approvalStatus === 'Approved').length}
          icon={Layers}
          tone="indigo"
          onClick={() => setActiveTab('leads')}
        />
        <SummaryStatCard
          label="Executive Members"
          value={
            executives.filter(
              (m) => m.approvalStatus === 'Approved' && m.status !== 'Removed',
            ).length
          }
          icon={Users}
          tone="emerald"
          active={activeTab === 'executives'}
          onClick={() => setActiveTab('executives')}
        />
        <SummaryStatCard
          label="Pending Approvals"
          value={pendingSubmissions.length}
          icon={Clock}
          tone="amber"
          active={activeTab === 'approvals'}
          onClick={() => setActiveTab('approvals')}
        />
        <SummaryStatCard
          label="Organization Events"
          value={events.length}
          icon={CalendarDays}
          tone="slate"
          active={activeTab === 'events'}
          onClick={() => setActiveTab('events')}
        />
      </div>

      {/* Contact Metadata Strip */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <Mail className="h-3.5 w-3.5 text-slate-400" />
          {organization.contactEmail}
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono">
          <Phone className="h-3.5 w-3.5 text-slate-400" />
          {canSeeContacts
            ? organization.contactPhone || 'Not provided'
            : 'Restricted (Admins Only)'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-slate-400" />
          {organization.location}
        </span>
        <StatusTag status={organization.status} />
      </div>

      {lastActivationNote && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900 break-all">
          <strong>Secure Invitation Ready:</strong> {lastActivationNote}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5">
        {(
          [
            { key: 'leads', label: 'Leads & Domains', count: approvedLeads.length },
            { key: 'executives', label: 'Executive Members', count: executives.filter((e) => e.status !== 'Removed').length },
            { key: 'events', label: 'Events', count: events.length },
            { key: 'approvals', label: 'Approvals & History', count: pendingSubmissions.length },
            ...(isSuperAdmin
              ? [{ key: 'email' as const, label: 'Official Email', count: undefined }]
              : []),
          ] as Array<{ key: OrgDetailTab; label: string; count?: number }>
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === tab.key
                ? 'bg-[#e6f0ff] text-[#1d4ed8]'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                  activeTab === tab.key
                    ? 'bg-[#1a73e8] text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: LEADS & DOMAINS */}
      {activeTab === 'leads' && (
        <div className="space-y-5">
          {/* Main Lead & Co-Lead */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Organization Leadership Hierarchy
              </h2>
              <p className="text-xs text-slate-500">
                Main Lead, Co-Lead, and designated Domain Leads governing official operations.
              </p>
            </div>
            {canSubmitOrEdit && (
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  openAddMember(
                    !mainLead ? 'Main Lead' : !coLead ? 'Co-Lead' : 'Domain Lead',
                  )
                }
                className="gap-1.5 text-xs"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {isSuperAdmin ? 'Assign Lead' : 'Nominate Lead (For Approval)'}
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              { title: 'Main Lead', role: 'Main Lead' as const, person: mainLead },
              { title: 'Co-Lead', role: 'Co-Lead' as const, person: coLead },
            ].map((slot) => (
              <Card key={slot.title} className="border-slate-200/80 shadow-xs">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#1d4ed8]">
                      <Crown className="h-3.5 w-3.5" />
                      {slot.title}
                    </span>
                    {slot.person?.accountStatus && (
                      <StatusTag status={slot.person.accountStatus} />
                    )}
                  </div>
                  {slot.person ? (
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <AvatarMonogram name={slot.person.name} tone="accent" />
                          <div>
                            <button
                              type="button"
                              onClick={() => setSelectedPerson(slot.person)}
                              className="text-sm font-bold text-slate-900 hover:text-[#1a73e8] text-left cursor-pointer"
                            >
                              {slot.person.name}
                            </button>
                            <p className="text-xs text-slate-600">{slot.person.designation}</p>
                            <p className="text-[11px] text-slate-500">
                              {slot.person.email} · {slot.person.departmentCode} · Year{' '}
                              {slot.person.academicYear ?? 3}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {isSuperAdmin && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={invitingMemberId === slot.person.id}
                            onClick={() => void handleInviteLead(slot.person!)}
                            className="h-7 gap-1 text-[11px]"
                          >
                            <Send className="h-3 w-3" />
                            {slot.person.accountStatus === 'Activated'
                              ? 'Re-send Activation'
                              : slot.person.accountStatus === 'Invited'
                                ? 'Resend Invite'
                                : 'Invite & Set Password'}
                          </Button>
                        )}
                        {canSubmitOrEdit && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => openEditMember(slot.person!)}
                              className="h-7 text-[11px]"
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => void handleRemoveMember(slot.person!)}
                              className="h-7 text-[11px] text-rose-600"
                            >
                              Remove
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="py-3 text-xs text-slate-500 flex items-center justify-between">
                      <span>No {slot.title} assigned yet.</span>
                      {canSubmitOrEdit && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openAddMember(slot.role)}
                          className="h-7 text-[11px]"
                        >
                          Assign {slot.title}
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Additional & Domain Leads Roster (always visible even before domains are created) */}
          {(() => {
            const extraLeads = approvedLeads.filter(
              (l) => l.id !== mainLead?.id && l.id !== coLead?.id,
            );
            if (extraLeads.length === 0) return null;
            return (
              <Card className="border-slate-200/80 shadow-xs">
                <CardHeader className="border-b border-slate-100 pb-3">
                  <CardTitle className="text-sm font-bold text-slate-900">
                    Domain &amp; Additional Leadership Roster ({extraLeads.length})
                  </CardTitle>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Assigned Domain Leads and additional chapter leads. Click Edit to link a domain or update designation.
                  </p>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {extraLeads.map((lead) => {
                      const linkedDomain =
                        domains.find(
                          (d) => d.id === lead.domainId || d.leadMemberId === lead.id,
                        ) ?? null;
                      return (
                        <div
                          key={lead.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5 flex flex-col justify-between"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <AvatarMonogram name={lead.name} size="sm" tone="accent" />
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => setSelectedPerson(lead)}
                                  className="truncate text-xs font-bold text-slate-900 hover:text-[#1a73e8] text-left cursor-pointer block"
                                >
                                  {lead.name}
                                </button>
                                <p className="truncate text-[11px] font-medium text-[#165ec6]">
                                  {lead.leadershipRole} · {lead.designation ?? lead.roleTitle}
                                </p>
                              </div>
                            </div>
                            {lead.accountStatus && <StatusTag status={lead.accountStatus} />}
                          </div>
                          <div className="text-[11px] text-slate-600 space-y-0.5">
                            <p className="truncate">{lead.email}</p>
                            <p>
                              Domain:{' '}
                              <span className="font-medium text-slate-800">
                                {linkedDomain?.name ?? lead.domainName ?? 'Unassigned Domain'}
                              </span>
                            </p>
                            <p>
                              {lead.departmentCode} · Year {lead.academicYear ?? 3}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-2">
                            {isSuperAdmin && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={invitingMemberId === lead.id}
                                onClick={() => void handleInviteLead(lead)}
                                className="h-7 gap-1 text-[11px]"
                              >
                                <Send className="h-3 w-3" />
                                {lead.accountStatus === 'Activated'
                                  ? 'Re-send Activation'
                                  : lead.accountStatus === 'Invited'
                                    ? 'Resend Invite'
                                    : 'Invite & Set Password'}
                              </Button>
                            )}
                            {canSubmitOrEdit && (
                              <div className="flex items-center gap-1 ml-auto">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => openEditMember(lead)}
                                  className="h-7 px-2 text-[11px]"
                                >
                                  Edit
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => void handleRemoveMember(lead)}
                                  className="h-7 px-2 text-[11px] text-rose-600"
                                >
                                  Remove
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* Domains Directory + Designated Domain Leads */}
          <Card className="border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-slate-900">
                  Organization Domains &amp; Domain Leads ({domains.length})
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Each domain can have one designated Domain Lead. Changes by leads require Super Admin approval.
                </p>
              </div>
              {canSubmitOrEdit && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={openAddDomain}
                  className="gap-1 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isSuperAdmin ? 'Create Domain' : 'Propose Domain'}
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-4">
              {domains.length === 0 ? (
                <EmptyState
                  title="No domains defined"
                  description="Create organization domains such as Technical, AI/ML, Design, or Marketing."
                />
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {domains.map((dom) => {
                    const dl =
                      members.find((m) => m.id === dom.leadMemberId && m.status !== 'Removed') ??
                      domainLeads.find((m) => m.domainId === dom.id);
                    return (
                      <div
                        key={dom.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 space-y-2.5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-xs font-bold text-slate-900">{dom.name}</h3>
                              <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">
                                {dom.description || 'Active organizational domain'}
                              </p>
                            </div>
                            <StatusTag status={dom.status} />
                          </div>
                          <div className="mt-3 rounded-lg border border-slate-200/80 bg-white px-2.5 py-2 text-[11px]">
                            <p className="text-[10px] font-semibold uppercase text-slate-400">
                              Designated Domain Lead
                            </p>
                            {dl || dom.leadName ? (
                              <div className="mt-1 flex items-center justify-between gap-2">
                                <div>
                                  <p className="font-semibold text-slate-900">
                                    {dl?.name ?? dom.leadName}
                                  </p>
                                  <p className="text-[10px] text-slate-500">
                                    {dl?.email ?? dom.leadEmail}
                                  </p>
                                </div>
                                {dl && isSuperAdmin && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={invitingMemberId === dl.id}
                                    onClick={() => void handleInviteLead(dl)}
                                    className="h-6 px-2 text-[10px] text-[#165ec6]"
                                  >
                                    {dl.accountStatus === 'Activated' ? 'Active' : 'Invite'}
                                  </Button>
                                )}
                              </div>
                            ) : (
                              <p className="mt-1 text-slate-500">Unassigned</p>
                            )}
                          </div>
                        </div>
                        {canSubmitOrEdit && (
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => openEditDomain(dom)}
                              className="h-7 px-2 text-[11px]"
                            >
                              <Pencil className="mr-1 h-3 w-3" />
                              {isSuperAdmin ? 'Manage Domain' : 'Propose Edit'}
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: EXECUTIVE MEMBERS (Replaces Students Section) */}
      {activeTab === 'executives' && (
        <div className="space-y-4">
          <Card className="border-slate-200/80 shadow-xs">
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <div className="relative min-w-[200px] flex-1 max-w-xs">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={execSearch}
                      onChange={(e) => setExecSearch(e.target.value)}
                      placeholder="Search name, email, roll number…"
                      className="h-9 pl-8 text-xs"
                    />
                  </div>
                  <select
                    value={execDomainFilter}
                    onChange={(e) => setExecDomainFilter(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="ALL">All Domains</option>
                    {domains.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={execYearFilter}
                    onChange={(e) => setExecYearFilter(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="ALL">All Years</option>
                    {[1, 2, 3, 4].map((y) => (
                      <option key={y} value={String(y)}>
                        Year {y}
                      </option>
                    ))}
                  </select>
                  <select
                    value={execDesigFilter}
                    onChange={(e) => setExecDesigFilter(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="ALL">All Designations</option>
                    {uniqueDesignations.map((desig) => (
                      <option key={desig} value={desig}>
                        {desig}
                      </option>
                    ))}
                  </select>
                  <select
                    value={execApprovalFilter}
                    onChange={(e) => setExecApprovalFilter(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="ALL">All Approval States</option>
                    <option value="Approved">Approved</option>
                    <option value="Pending Approval">Pending Approval</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                {canSubmitOrEdit && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openAddMember('Executive Member')}
                    className="gap-1.5 text-xs"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    {isSuperAdmin ? 'Add Executive Member' : 'Submit Executive Member'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {filteredExecutives.length === 0 ? (
            <Card className="border-slate-200/80">
              <EmptyState
                title="No executive members match these filters"
                description="Add executive members under approved domains or reset the search filters."
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filteredExecutives.map((exec) => (
                <Card key={exec.id} className="border-slate-200/80 shadow-xs">
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <AvatarMonogram name={exec.name} size="sm" tone="indigo" />
                        <div>
                          <button
                            type="button"
                            onClick={() => setSelectedPerson(exec)}
                            className="text-xs font-bold text-slate-900 hover:text-[#1a73e8] text-left cursor-pointer"
                          >
                            {exec.name}
                          </button>
                          <p className="text-[11px] font-medium text-[#165ec6]">
                            {exec.designation ?? exec.roleTitle}
                          </p>
                        </div>
                      </div>
                      <StatusTag status={exec.approvalStatus} />
                    </div>
                    <div className="text-[11px] text-slate-600 space-y-1">
                      <p className="truncate">{exec.email}</p>
                      <p>
                        {exec.domainName || 'General'} · Roll: {exec.studentId || '—'} ·{' '}
                        {exec.departmentCode} (Year {exec.academicYear ?? 3})
                      </p>
                      {exec.status === 'Inactive' && (
                        <StatusTag status="Inactive" />
                      )}
                      {exec.rejectionReason && (
                        <p className="text-rose-600">Rejection reason: {exec.rejectionReason}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                      <div className="flex items-center gap-2">
                        {exec.linkedinUrl && (
                          <a
                            href={exec.linkedinUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#165ec6] hover:underline"
                          >
                            LinkedIn <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      {canSubmitOrEdit && (
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => openEditMember(exec)}
                            className="h-7 px-2 text-[11px]"
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => void handleRemoveMember(exec)}
                            className="h-7 px-2 text-[11px] text-rose-600"
                          >
                            Remove
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ORGANIZATION EVENTS */}
      {activeTab === 'events' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'Upcoming', 'Ongoing', 'Completed', 'Draft', 'Cancelled'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setEventStatusFilter(f)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    eventStatusFilter === f
                      ? 'bg-[#e6f0ff] text-[#1d4ed8] font-semibold'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            {canCreateEvents && (
              <Button
                type="button"
                size="sm"
                onClick={() => router.push(`/events/new?org=${organization.id}`)}
                className="gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Create Organization Event
              </Button>
            )}
          </div>

          {filteredEvents.length === 0 ? (
            <Card className="border-slate-200/80">
              <EmptyState
                title="No events found for this filter"
                description={`Create or link an event to ${organization.name} to track registrations, attendance, and certificates.`}
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredEvents.map((evt) => (
                <Card key={evt.id} className="border-slate-200/80 shadow-xs">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[11px] font-bold text-[#165ec6]">
                          {evt.eventCode} · {evt.category}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">{evt.name}</h3>
                      </div>
                      <StatusTag status={evt.status} />
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{evt.description}</p>
                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-600">
                      <p>
                        <strong>Organizer:</strong> {evt.organizerName}
                      </p>
                      <p>
                        <strong>Date:</strong> {evt.eventDate} ({evt.startTime}–{evt.endTime})
                      </p>
                      <p>
                        <strong>Venue:</strong> {evt.venue}
                      </p>
                      <p>
                        <strong>Capacity:</strong> {evt.registrationCount ?? 0} / {evt.maxCapacity} reg ·{' '}
                        {evt.presentCount ?? 0} present
                      </p>
                      <p>
                        <strong>Certificates:</strong> {evt.certificatesIssuedCount ?? 0} issued
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => router.push(`/events/${evt.id}`)}
                      className="w-full justify-between text-xs font-semibold text-[#165ec6]"
                    >
                      Open Event Management Workspace
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: APPROVALS & ACTIVITY HISTORY */}
      {activeTab === 'approvals' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#165ec6]" />
              Submitted Leadership, Domain &amp; Roster Changes ({submissions.length})
            </h2>
            {submissions.length === 0 ? (
              <Card className="p-6 text-center text-xs text-slate-500">
                No approval submissions logged for this organization yet.
              </Card>
            ) : (
              submissions.map((sub) => (
                <Card key={sub.id} className="border-slate-200/80 shadow-xs">
                  <CardContent className="p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">{sub.title}</p>
                        <p className="text-slate-600">{sub.summary}</p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Submitted by <strong>{sub.submittedByName}</strong> · {sub.submittedAt}
                        </p>
                      </div>
                      <StatusTag status={sub.status} />
                    </div>

                    {sub.previousPayload && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 rounded-lg bg-slate-50 p-2.5 text-[11px]">
                        <div>
                          <p className="font-semibold text-slate-500">Previous Approved</p>
                          <pre className="mt-1 whitespace-pre-wrap break-words text-slate-700 font-mono text-[10px]">
                            {JSON.stringify(sub.previousPayload, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <p className="font-semibold text-[#165ec6]">Proposed Change</p>
                          <pre className="mt-1 whitespace-pre-wrap break-words text-slate-900 font-mono text-[10px]">
                            {JSON.stringify(sub.proposedPayload, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}

                    {sub.reviewedByName && (
                      <p className="text-[11px] text-slate-600">
                        Reviewed by <strong>{sub.reviewedByName}</strong> on {sub.reviewedAt}
                        {sub.rejectionReason ? ` — Reason: ${sub.rejectionReason}` : ''}
                      </p>
                    )}

                    {isSuperAdmin && sub.status === 'Pending Approval' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          disabled={reviewingSubId === sub.id || sub.submittedById === currentUser?.id}
                          onClick={() => void handleReviewSubmission(sub, 'Approved')}
                          className="h-8 gap-1 text-xs bg-emerald-600 hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={reviewingSubId === sub.id}
                          onClick={() => {
                            setRejectTarget(sub);
                            setRejectReason('');
                          }}
                          className="h-8 gap-1 text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <History className="h-4 w-4 text-[#165ec6]" />
              Organization Activity Log ({activities.length})
            </h2>
            <Card className="border-slate-200/80 shadow-xs">
              <CardContent className="p-4 divide-y divide-slate-100 max-h-[540px] overflow-auto">
                {activities.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">No activity logged yet.</p>
                ) : (
                  activities.map((act) => (
                    <div key={act.id} className="py-2.5 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{act.action}</span>
                        <span className="text-[10px] text-slate-400">{act.createdAt}</span>
                      </div>
                      <p className="text-slate-600">{act.summary}</p>
                      <p className="text-[10px] text-slate-400">
                        {act.actorName} ({act.actorRole})
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 5: OFFICIAL ORGANIZATION EMAILS (Super Admin Only) */}
      {activeTab === 'email' && isSuperAdmin && (
        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Mail className="h-4 w-4 text-[#165ec6]" />
              Official Organization Communication &amp; Appointments
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <Label>Recipient Group</Label>
                <select
                  value={emailTargetGroup}
                  onChange={(e) =>
                    setEmailTargetGroup(e.target.value as typeof emailTargetGroup)
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                >
                  <option value="main_lead">Main Lead</option>
                  <option value="co_lead">Co-Lead</option>
                  <option value="domain_leads_all">All Domain Leads</option>
                  <option value="domain_leads_selected">Selected Domain Leads</option>
                  <option value="executives_all">All Executive Members</option>
                  <option value="executives_selected">Selected Executive Members</option>
                  <option value="custom_selection">Custom Selection</option>
                </select>
              </div>
              <div>
                <Label>Filter by Domain</Label>
                <select
                  value={emailDomainFilter}
                  onChange={(e) => setEmailDomainFilter(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                >
                  <option value="ALL">All Domains</option>
                  {domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Filter by Academic Year</Label>
                <select
                  value={emailYearFilter}
                  onChange={(e) => setEmailYearFilter(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                >
                  <option value="ALL">All Years</option>
                  {[1, 2, 3, 4].map((y) => (
                    <option key={y} value={String(y)}>
                      Year {y}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Filter by Designation</Label>
                <select
                  value={emailDesigFilter}
                  onChange={(e) => setEmailDesigFilter(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                >
                  <option value="ALL">All Designations</option>
                  {uniqueDesignations.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(emailTargetGroup === 'domain_leads_selected' ||
              emailTargetGroup === 'executives_selected' ||
              emailTargetGroup === 'custom_selection') && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <p className="font-semibold text-slate-800">Select Individual Recipients</p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3 max-h-40 overflow-auto">
                  {members
                    .filter((m) => allowPendingOverride || m.approvalStatus === 'Approved')
                    .map((m) => (
                      <label
                        key={m.id}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedEmailMemberIds.includes(m.id)}
                          onChange={() =>
                            setSelectedEmailMemberIds((prev) =>
                              prev.includes(m.id)
                                ? prev.filter((x) => x !== m.id)
                                : [...prev, m.id],
                            )
                          }
                        />
                        <span className="truncate font-medium">
                          {m.name} ({m.designation ?? m.leadershipRole})
                        </span>
                      </label>
                    ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2">
              <span className="font-medium text-blue-900">
                Matched Approved Recipients: <strong>{emailMatchingRecipients.length}</strong>{' '}
                (sent individually — recipient addresses are never exposed to peers)
              </span>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700">
                <input
                  type="checkbox"
                  checked={allowPendingOverride}
                  onChange={(e) => setAllowPendingOverride(e.target.checked)}
                />
                Allow unapproved pending members
              </label>
            </div>

            <div>
              <Label>Load Official Email Template</Label>
              <select
                defaultValue=""
                onChange={(e) => {
                  const tpl = state.emailTemplates.find((t) => t.id === e.target.value);
                  if (tpl) {
                    setEmailSubject(tpl.subject);
                    setEmailBody(tpl.body);
                  }
                }}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="">-- Choose an Official BuildX Template --</option>
                {officialEmailTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Label>Email Subject (supports {'{{name}}'}, {'{{organization}}'}, {'{{domain}}'}, {'{{designation}}'})</Label>
              <Input
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                placeholder={`Official Communication — ${organization.name}`}
                className="mt-1"
              />
            </div>

            <div>
              <Label>Official Message Content</Label>
              <Textarea
                rows={7}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                placeholder="Write the official appointment letter or instructions using {{name}}, {{designation}}, {{domain}}, {{organization}}..."
                className="mt-1"
              />
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                disabled={emailMatchingRecipients.length === 0 || !emailSubject.trim() || !emailBody.trim()}
                onClick={() => setEmailConfirmOpen(true)}
                className="gap-1.5 text-xs"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Preview &amp; Send Official Email ({emailMatchingRecipients.length})
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Selected Member Detail Dialog */}
      <Dialog open={Boolean(selectedPerson)} onOpenChange={(o) => !o && setSelectedPerson(null)}>
        <DialogContent className="sm:max-w-md">
          {selectedPerson && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedPerson.name}</DialogTitle>
                <DialogDescription>
                  {selectedPerson.leadershipRole} · {selectedPerson.designation ?? selectedPerson.roleTitle}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 text-xs">
                <p>
                  <strong>Email:</strong> {selectedPerson.email}
                </p>
                <p>
                  <strong>Contact Number:</strong>{' '}
                  {canSeeContacts
                    ? selectedPerson.phone || 'Not provided'
                    : 'Restricted (Admins Only)'}
                </p>
                <p>
                  <strong>Domain:</strong> {selectedPerson.domainName || 'Organization Leadership'}
                </p>
                <p>
                  <strong>Department &amp; Year:</strong> {selectedPerson.departmentCode} · Year{' '}
                  {selectedPerson.academicYear ?? 3}
                </p>
                <p>
                  <strong>Roll Number:</strong> {selectedPerson.studentId || '—'}
                </p>
                {selectedPerson.linkedinUrl && (
                  <p>
                    <strong>LinkedIn:</strong>{' '}
                    <a
                      href={selectedPerson.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#165ec6] underline"
                    >
                      {selectedPerson.linkedinUrl}
                    </a>
                  </p>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Domain Create / Edit Dialog */}
      <Dialog open={domainDialogOpen} onOpenChange={setDomainDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingDomain
                ? isSuperAdmin
                  ? `Manage Domain: ${editingDomain.name}`
                  : `Propose Edit: ${editingDomain.name}`
                : isSuperAdmin
                  ? 'Create Organization Domain'
                  : 'Propose New Organization Domain'}
            </DialogTitle>
            <DialogDescription>
              Domains group Executive Members and receive one designated Domain Lead.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveDomain} className="space-y-3 text-xs">
            <div>
              <Label>Domain Name</Label>
              <Input
                value={domainForm.name}
                onChange={(e) => setDomainForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. AI/ML, Cloud Computing, Design"
                required
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                rows={3}
                value={domainForm.description}
                onChange={(e) => setDomainForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Domain responsibilities and workshops scope"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Status</Label>
                <select
                  value={domainForm.status}
                  onChange={(e) =>
                    setDomainForm((f) => ({
                      ...f,
                      status: e.target.value as 'Active' | 'Inactive',
                    }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div>
                <Label>Designated Domain Lead</Label>
                <select
                  value={domainForm.leadMemberId}
                  onChange={(e) =>
                    setDomainForm((f) => ({ ...f, leadMemberId: e.target.value }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  <option value="">Unassigned</option>
                  {members
                    .filter((m) => m.status !== 'Removed' && m.approvalStatus === 'Approved')
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.departmentCode})
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDomainDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingDomain}>
                {savingDomain ? 'Saving…' : isSuperAdmin ? 'Save Domain' : 'Submit for Approval'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Member Dialog */}
      <Dialog open={memberDialogOpen} onOpenChange={setMemberDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingMember
                ? `Edit ${editingMember.name}`
                : isSuperAdmin
                  ? 'Add Organization Lead / Executive'
                  : 'Submit Member / Lead for Approval'}
            </DialogTitle>
            <DialogDescription>
              Executive members must be linked to one of the organization&apos;s domains.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveMember} className="space-y-3 text-xs">
            {!editingMember && (
              <DirectoryPersonPicker
                label="Search Existing Student (Optional Quick Fill)"
                placeholder="Search by student name, roll no, email, or dept..."
                students={state.students}
                selectedHint={pickedMemberHint}
                onSelectStudent={(stu) => {
                  setPickedMemberHint(`${stu.name} (${stu.studentId})`);
                  setMemberForm((f) => ({
                    ...f,
                    name: stu.name,
                    email: stu.email,
                    studentId: stu.studentId,
                    departmentCode: stu.departmentCode,
                    academicYear: stu.year,
                    ...(canSeeContacts && stu.phone ? { phone: stu.phone } : {}),
                  }));
                  setMemberErrors({});
                }}
                onClear={() => {
                  setPickedMemberHint(null);
                  setMemberForm((f) => ({
                    ...f,
                    name: '',
                    email: '',
                    studentId: '',
                    phone: '',
                  }));
                }}
              />
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Full Name</Label>
                <Input
                  value={memberForm.name}
                  onChange={(e) => setMemberForm((f) => ({ ...f, name: e.target.value }))}
                />
                {memberErrors.name && <p className="text-rose-600">{memberErrors.name}</p>}
              </div>
              <div>
                <Label>Email Address</Label>
                <Input
                  type="email"
                  value={memberForm.email}
                  onChange={(e) => setMemberForm((f) => ({ ...f, email: e.target.value }))}
                />
                {memberErrors.email && <p className="text-rose-600">{memberErrors.email}</p>}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Leadership / Team Role</Label>
                <select
                  value={memberForm.leadershipRole}
                  onChange={(e) =>
                    setMemberForm((f) => ({
                      ...f,
                      leadershipRole: e.target.value as OrganizationLeadershipRole,
                    }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  {ORGANIZATION_LEADERSHIP_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Domain</Label>
                <select
                  value={memberForm.domainId}
                  onChange={(e) => setMemberForm((f) => ({ ...f, domainId: e.target.value }))}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  <option value="">Organization-Wide / No Domain</option>
                  {domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Designation / Title</Label>
                <Input
                  list="exec-desig-suggestions"
                  value={memberForm.designation}
                  onChange={(e) => setMemberForm((f) => ({ ...f, designation: e.target.value }))}
                />
                <datalist id="exec-desig-suggestions">
                  {EXECUTIVE_DESIGNATION_EXAMPLES.map((ex) => (
                    <option key={ex} value={ex} />
                  ))}
                </datalist>
              </div>
              <div>
                <Label>Student ID / Roll Number</Label>
                <Input
                  value={memberForm.studentId}
                  onChange={(e) => setMemberForm((f) => ({ ...f, studentId: e.target.value }))}
                  placeholder="e.g. 24CS012"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label>Department</Label>
                <select
                  value={memberForm.departmentCode}
                  onChange={(e) =>
                    setMemberForm((f) => ({ ...f, departmentCode: e.target.value }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  {state.departments.map((d) => (
                    <option key={d.id} value={d.code}>
                      {d.code}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Academic Year</Label>
                <select
                  value={memberForm.academicYear}
                  onChange={(e) =>
                    setMemberForm((f) => ({
                      ...f,
                      academicYear: Number(e.target.value) as 1 | 2 | 3 | 4,
                    }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  {[1, 2, 3, 4].map((y) => (
                    <option key={y} value={y}>
                      Year {y}
                    </option>
                  ))}
                </select>
              </div>
              {canSeeContacts && (
                <div>
                  <Label>Contact Number</Label>
                  <Input
                    value={memberForm.phone}
                    onChange={(e) => setMemberForm((f) => ({ ...f, phone: e.target.value }))}
                  />
                  {memberErrors.phone && <p className="text-rose-600">{memberErrors.phone}</p>}
                </div>
              )}
            </div>
            <div>
              <Label>LinkedIn Profile URL (Optional)</Label>
              <Input
                value={memberForm.linkedinUrl}
                onChange={(e) => setMemberForm((f) => ({ ...f, linkedinUrl: e.target.value }))}
                placeholder="https://linkedin.com/in/username"
              />
              {memberErrors.linkedinUrl && (
                <p className="text-rose-600">{memberErrors.linkedinUrl}</p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setMemberDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingMember}>
                {savingMember
                  ? 'Saving…'
                  : isSuperAdmin
                    ? 'Save to Roster'
                    : 'Submit for Super Admin Approval'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Organization Modal */}
      <Dialog open={editOrgOpen} onOpenChange={setEditOrgOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {isSuperAdmin ? 'Edit Organization Profile' : 'Submit Organization Profile Update'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveOrg} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Name</Label>
                <Input
                  value={editOrgForm.name}
                  onChange={(e) => setEditOrgForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div>
                <Label>Category</Label>
                <select
                  value={editOrgForm.category}
                  onChange={(e) => setEditOrgForm((f) => ({ ...f, category: e.target.value }))}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  {ORGANIZATION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <Label>Tagline</Label>
              <Input
                value={editOrgForm.tagline}
                onChange={(e) => setEditOrgForm((f) => ({ ...f, tagline: e.target.value }))}
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                rows={3}
                value={editOrgForm.description}
                onChange={(e) => setEditOrgForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Contact Email</Label>
                <Input
                  value={editOrgForm.contactEmail}
                  onChange={(e) =>
                    setEditOrgForm((f) => ({ ...f, contactEmail: e.target.value }))
                  }
                />
              </div>
              {canSeeContacts && (
                <div>
                  <Label>Contact Phone</Label>
                  <Input
                    value={editOrgForm.contactPhone}
                    onChange={(e) =>
                      setEditOrgForm((f) => ({ ...f, contactPhone: e.target.value }))
                    }
                  />
                </div>
              )}
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5">
              <span>Banner: {editOrgForm.bannerFileName || 'Default campus banner'}</span>
              <input
                ref={bannerInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleBannerUpload(file);
                }}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={uploadingBanner}
                onClick={() => bannerInputRef.current?.click()}
              >
                <ImagePlus className="mr-1 h-3.5 w-3.5" /> Change Banner
              </Button>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOrgOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingOrg}>
                {savingOrg ? 'Saving…' : isSuperAdmin ? 'Save Changes' : 'Submit for Approval'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reject Submission Modal */}
      <Dialog open={Boolean(rejectTarget)} onOpenChange={(o) => !o && setRejectTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Organization Submission</DialogTitle>
            <DialogDescription>
              Provide a clear reason for rejecting &ldquo;{rejectTarget?.title}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <Textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this change cannot be approved..."
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={!rejectReason.trim() || !rejectTarget}
                onClick={() =>
                  rejectTarget &&
                  void handleReviewSubmission(rejectTarget, 'Rejected', rejectReason)
                }
              >
                Confirm Rejection
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Official Email Confirmation Modal */}
      <Dialog open={emailConfirmOpen} onOpenChange={setEmailConfirmOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Confirm Official Communication Dispatch</DialogTitle>
            <DialogDescription>
              Sending individually to {emailMatchingRecipients.length} approved recipient(s) in{' '}
              {organization.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p>
                <strong>Sample Recipient:</strong> {emailMatchingRecipients[0]?.name} (
                {emailMatchingRecipients[0]?.email})
              </p>
              <p>
                <strong>Rendered Subject:</strong>{' '}
                {emailSubject.replace(/\{\{\s*name\s*\}\}/gi, emailMatchingRecipients[0]?.name ?? '')}
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEmailConfirmOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={sendingOfficialEmail}
                onClick={() => void handleSendOfficialEmails()}
              >
                {sendingOfficialEmail ? 'Dispatching…' : 'Confirm & Send Emails'}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
