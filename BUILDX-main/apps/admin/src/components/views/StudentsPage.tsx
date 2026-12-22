'use client';

import { StudentRecord } from '@/components/students/StudentRecord';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input, Label } from '@/components/ui/input-primitives';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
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
  countStudentStatuses,
  filterStudents,
  formatDisplayDate,
  validateStudentInput,
} from '@/lib/analytics';
import {
  AvatarMonogram,
  EmptyState,
  PageHeroBanner,
  Pagination,
  StatusTag,
  SummaryStatCard,
} from '@/components/common/UiPrimitives';
import type { AccountStatus, OrganizationRecord, RoleId, Student, UserAccount } from '@/types/buildx';

const PAGE_SIZE = 10;

type AccountsTab = 'students' | 'admins' | 'restricted';

const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Super Admin',
  admin: 'Platform Admin',
  principal: 'Principal',
  hod: 'Department HOD',
  organization_lead: 'Organization Lead',
  domain_lead: 'Domain Lead',
  student: 'Student',
};

export function StudentsPage() {
  const {
    state,
    addStudent,
    updateStudent,
    setStudentStatus,
    bulkUpdateStudentStatus,
    deleteStudents,
    refreshState,
    showToast,
    pendingCreateModal,
    setPendingCreateModal,
  } = useBuildX();

  const [activeTab, setActiveTab] = useState<AccountsTab>('students');
  const [query, setQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [drawerStudent, setDrawerStudent] = useState<Student | null>(null);
  const [drawerStaff, setDrawerStaff] = useState<UserAccount | null>(null);
  const [saving, setSaving] = useState(false);

  const [staffAccounts, setStaffAccounts] = useState<UserAccount[]>([]);
  const [staffLoaded, setStaffLoaded] = useState(false);
  const [organizationsList, setOrganizationsList] = useState<OrganizationRecord[]>([]);
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [provisioning, setProvisioning] = useState(false);
  const [provisionForm, setProvisionForm] = useState({
    name: '',
    email: '',
    role: 'admin' as RoleId,
    title: '',
    departmentCode: 'none',
    organizationId: 'none',
    phone: '',
    sendInvite: true,
  });
  const [lifecycleBusy, setLifecycleBusy] = useState(false);
  const loadingStaff = activeTab === 'admins' && !staffLoaded;
  const isSuperAdmin = state.currentUser?.role === 'super_admin';
  const canSeePhone =
    state.currentUser?.role === 'super_admin' || state.currentUser?.role === 'admin';

  const [formState, setFormState] = useState({
    name: '',
    email: '',
    studentId: '',
    departmentCode: 'CSE',
    year: 1 as 1 | 2 | 3 | 4,
    status: 'Active' as AccountStatus,
    phone: '',
    gpa: '8.5',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!provisionOpen || organizationsList.length > 0) return;
    let active = true;
    fetch('/api/organizations', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { organizations: [] }))
      .then((data: { organizations?: OrganizationRecord[] }) => {
        if (active && Array.isArray(data.organizations)) {
          setOrganizationsList(data.organizations);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [provisionOpen, organizationsList.length]);

  useEffect(() => {
    if (activeTab !== 'admins' || staffLoaded) return;
    let active = true;
    fetch('/api/auth/accounts?mode=all', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { accounts: [] }))
      .then((data: { accounts?: UserAccount[] }) => {
        if (!active) return;
        const staff = (data.accounts ?? []).filter((a) => a.role !== 'student');
        setStaffAccounts(staff);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setStaffLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [activeTab, staffLoaded]);

  const handleProvisionAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setProvisioning(true);
    try {
      const selectedOrg =
        provisionForm.organizationId !== 'none'
          ? organizationsList.find((o) => o.id === provisionForm.organizationId)
          : undefined;
      const res = await fetch('/api/auth/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: provisionForm.name.trim(),
          email: provisionForm.email.trim(),
          role: provisionForm.role,
          title: provisionForm.title.trim() || undefined,
          departmentCode:
            provisionForm.departmentCode !== 'none' ? provisionForm.departmentCode : undefined,
          organizationId: selectedOrg?.id,
          organizationName: selectedOrg?.name,
          phone: provisionForm.phone.trim() || undefined,
          sendInvite: provisionForm.sendInvite,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        account?: UserAccount;
        inviteNote?: string;
      };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to provision account.', 'error');
        return;
      }
      showToast(
        data.inviteNote
          ? `Provisioned ${data.account?.name ?? 'account'}: ${data.inviteNote}`
          : `Provisioned ${data.account?.name ?? 'account'}.`,
      );
      setProvisionOpen(false);
      setProvisionForm({
        name: '',
        email: '',
        role: 'admin',
        title: '',
        departmentCode: 'none',
        organizationId: 'none',
        phone: '',
        sendInvite: true,
      });
      setStaffLoaded(false);
      await refreshState();
    } catch {
      showToast('Network error while provisioning account.', 'error');
    } finally {
      setProvisioning(false);
    }
  };

  const handleAccountLifecycle = async (
    account: UserAccount,
    action: 'toggle_active' | 'send_invite' | 'send_password_reset',
  ) => {
    setLifecycleBusy(true);
    try {
      const res = await fetch('/api/auth/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: account.id, action }),
      });
      const data = (await res.json()) as {
        error?: string;
        account?: UserAccount;
        note?: string;
      };
      if (!res.ok) {
        showToast(data.error ?? 'Account update failed.', 'error');
        return;
      }
      if (data.account) {
        setDrawerStaff(data.account);
        setStaffAccounts((prev) =>
          prev.map((item) => (item.id === data.account!.id ? data.account! : item)),
        );
      }
      showToast(data.note ?? 'Account updated.');
      await refreshState();
    } catch {
      showToast('Network error updating account.', 'error');
    } finally {
      setLifecycleBusy(false);
    }
  };

  const statusCounts = useMemo(
    () => countStudentStatuses(state.students),
    [state.students],
  );

  const baseStudents = useMemo(() => {
    if (activeTab === 'restricted') {
      return state.students.filter((s) => s.status !== 'Active');
    }
    return state.students;
  }, [state.students, activeTab]);

  const filtered = useMemo(
    () => filterStudents(baseStudents, query, deptFilter, yearFilter, statusFilter),
    [baseStudents, query, deptFilter, yearFilter, statusFilter],
  );

  const filteredStaff = useMemo(() => {
    const q = query.trim().toLowerCase();
    return staffAccounts.filter((acc) => {
      if (deptFilter !== 'all' && acc.departmentCode !== deptFilter) return false;
      if (!q) return true;
      return (
        acc.name.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        (acc.phone ?? '').toLowerCase().includes(q) ||
        acc.role.toLowerCase().includes(q)
      );
    });
  }, [staffAccounts, query, deptFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const allOnPageSelected =
    paginated.length > 0 && paginated.every((s) => selectedIds.includes(s.id));

  const toggleSelectAllPage = () => {
    if (allOnPageSelected) {
      const pageSet = new Set(paginated.map((s) => s.id));
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...paginated.map((s) => s.id)])));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const effectiveAddModalOpen = addModalOpen || pendingCreateModal === 'student';

  const closeAddModal = () => {
    setAddModalOpen(false);
    if (pendingCreateModal === 'student') {
      setPendingCreateModal(null);
    }
  };

  const openAddModal = useCallback(() => {
    setEditingStudent(null);
    setFormState({
      name: '',
      email: '',
      studentId: `BX2026CS${String(100 + state.students.length).slice(-3)}`,
      departmentCode: 'CSE',
      year: 1,
      status: 'Active',
      phone: '',
      gpa: '8.5',
    });
    setFormErrors({});
    setAddModalOpen(true);
  }, [state.students.length]);

  const openEditModal = (stu: Student) => {
    setEditingStudent(stu);
    setFormState({
      name: stu.name,
      email: stu.email,
      studentId: stu.studentId,
      departmentCode: stu.departmentCode,
      year: stu.year,
      status: stu.status,
      phone: stu.phone ?? '',
      gpa: stu.gpa ?? '8.5',
    });
    setFormErrors({});
    setAddModalOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateStudentInput({
      ...formState,
      phone: !canSeePhone && editingStudent && !formState.phone.trim()
        ? '9999999999'
        : formState.phone,
    });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    setSaving(true);
    let ok = false;

    if (editingStudent) {
      ok = await updateStudent(editingStudent.id, {
        name: formState.name.trim(),
        email: formState.email.trim(),
        studentId: formState.studentId.trim().toUpperCase(),
        departmentCode: formState.departmentCode,
        year: formState.year,
        status: formState.status,
        gpa: formState.gpa.trim() || editingStudent.gpa || '8.5',
        ...(canSeePhone ? { phone: formState.phone.trim() } : {}),
      });
    } else {
      ok = await addStudent({
        name: formState.name.trim(),
        email: formState.email.trim(),
        studentId: formState.studentId.trim().toUpperCase(),
        departmentCode: formState.departmentCode,
        year: formState.year,
        status: formState.status,
        phone: formState.phone.trim(),
        gpa: formState.gpa.trim() || '8.5',
      });
      if (ok) setPage(1);
    }

    setSaving(false);
    if (ok) closeAddModal();
  };

  const handleExportCsv = () => {
    const params = new URLSearchParams({
      q: query,
      dept: deptFilter,
      year: yearFilter,
      status: statusFilter,
    });
    const a = document.createElement('a');
    a.href = `/api/students/export?${params.toString()}`;
    a.download = 'buildx-students.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Exported ${filtered.length} student records to CSV.`);
  };

  const resetFilters = () => {
    setQuery('');
    setDeptFilter('all');
    setYearFilter('all');
    setStatusFilter('all');
    setPage(1);
  };

  const restrictedTotal = statusCounts.Inactive + statusCounts.Suspended;

  return (
    <div className="space-y-5">
      {/* Page Hero Banner */}
      <PageHeroBanner
        title="Students & Accounts"
        description="Manage student portal enrollment, institutional accounts, verification, and access controls."
        illustrationSrc="/assets/students_group_hero.png"
        illustrationAlt="Build-X Students"
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              className="gap-2 bg-white text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
            {isSuperAdmin && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setProvisionOpen(true)}
                className="gap-2 bg-white text-xs"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Provision Account
              </Button>
            )}
            <Button type="button" onClick={openAddModal} className="gap-2 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add Student
            </Button>
          </>
        }
      />

      {/* Summary Metric Cards */}
      <section
        aria-label="Account summary metrics"
        className="grid grid-cols-2 gap-3.5 xl:grid-cols-4"
      >
        <SummaryStatCard
          label="Total Students"
          value={state.students.length}
          sublabel="Registered accounts"
          icon={Users}
          tone="blue"
          active={activeTab === 'students' && statusFilter === 'all'}
          onClick={() => {
            setActiveTab('students');
            setStatusFilter('all');
            setPage(1);
          }}
        />
        <SummaryStatCard
          label="Active Accounts"
          value={statusCounts.Active}
          sublabel="Accounts enabled"
          icon={UserCheck}
          tone="emerald"
          active={activeTab === 'students' && statusFilter === 'Active'}
          onClick={() => {
            setActiveTab('students');
            setStatusFilter('Active');
            setPage(1);
          }}
        />
        <SummaryStatCard
          label="Inactive Accounts"
          value={statusCounts.Inactive}
          sublabel="Pending / inactive"
          icon={UserX}
          tone="amber"
          active={statusFilter === 'Inactive'}
          onClick={() => {
            setActiveTab('students');
            setStatusFilter('Inactive');
            setPage(1);
          }}
        />
        <SummaryStatCard
          label="Blocked / Suspended"
          value={statusCounts.Suspended}
          sublabel="Access restricted"
          icon={ShieldAlert}
          tone="rose"
          active={statusFilter === 'Suspended'}
          onClick={() => {
            setActiveTab('students');
            setStatusFilter('Suspended');
            setPage(1);
          }}
        />
      </section>

      {/* Main Directory Card */}
      <Card className="overflow-hidden py-0">
        {/* Directory Tabs */}
        <div className="px-5 pt-2">
          <Tabs
            value={activeTab}
            onValueChange={(v) => {
              setActiveTab(v as AccountsTab);
              setSelectedIds([]);
              setPage(1);
            }}
          >
            <TabsList>
              <TabsTrigger value="students">
                Students
                <span className="rounded-full bg-[#e6f0ff] px-2 py-0.5 text-[11px] font-semibold text-[#1d4ed8] tabular-nums">
                  {state.students.length}
                </span>
              </TabsTrigger>
              <TabsTrigger value="admins">
                Admin Accounts
                {staffAccounts.length > 0 && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                    {staffAccounts.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="restricted">
                Inactive / Blocked
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                  {restrictedTotal}
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="text"
              aria-label="Search accounts"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={
                activeTab === 'admins'
                  ? 'Search institutional staff by name, email, or role...'
                  : 'Search by name, email, or roll number...'
              }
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
              <SelectTrigger aria-label="Filter by department" className="h-9 w-40 rounded-xl bg-white text-xs">
                <SelectValue>
                  {deptFilter === 'all' ? 'All departments' : deptFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {state.departments.map((d) => (
                  <SelectItem key={d.id} value={d.code}>
                    {d.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {activeTab !== 'admins' && (
              <>
                <Select
                  value={yearFilter}
                  onValueChange={(v) => {
                    if (v) {
                      setYearFilter(v);
                      setPage(1);
                    }
                  }}
                >
                  <SelectTrigger aria-label="Filter by year" className="h-9 w-32 rounded-xl bg-white text-xs">
                    <SelectValue>
                      {yearFilter === 'all' ? 'All years' : `Year ${yearFilter}`}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All years</SelectItem>
                    <SelectItem value="1">Year 1</SelectItem>
                    <SelectItem value="2">Year 2</SelectItem>
                    <SelectItem value="3">Year 3</SelectItem>
                    <SelectItem value="4">Year 4</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={statusFilter}
                  onValueChange={(v) => {
                    if (v) {
                      setStatusFilter(v);
                      setPage(1);
                    }
                  }}
                >
                  <SelectTrigger aria-label="Filter by status" className="h-9 w-36 rounded-xl bg-white text-xs">
                    <SelectValue>
                      {statusFilter === 'all' ? 'All status' : statusFilter}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All status</SelectItem>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                    <SelectItem value="Suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </>
            )}

            {(query || deptFilter !== 'all' || yearFilter !== 'all' || statusFilter !== 'all') && (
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

        {/* Bulk Action Bar */}
        {activeTab !== 'admins' && selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-200/70 bg-[#eef5ff] px-5 py-2.5 text-xs">
            <span className="font-semibold text-[#1d4ed8] tabular-nums">
              {selectedIds.length} student(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={async () => {
                  const ok = await bulkUpdateStudentStatus(selectedIds, 'Active');
                  if (ok) setSelectedIds([]);
                }}
                className="gap-1 bg-white text-emerald-700 hover:bg-emerald-50"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Activate
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={async () => {
                  const ok = await bulkUpdateStudentStatus(selectedIds, 'Suspended');
                  if (ok) setSelectedIds([]);
                }}
                className="gap-1 bg-white text-amber-800 hover:bg-amber-50"
              >
                <UserX className="h-3.5 w-3.5" />
                Suspend
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={async () => {
                  const ok = await deleteStudents(selectedIds);
                  if (ok) setSelectedIds([]);
                }}
                className="gap-1 bg-white text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </Button>
            </div>
          </div>
        )}

        {/* Table Content */}
        {activeTab === 'admins' ? (
          loadingStaff ? (
            <div className="px-6 py-12 text-center text-xs text-slate-500">
              Loading institutional admin &amp; faculty accounts…
            </div>
          ) : filteredStaff.length === 0 ? (
            <EmptyState
              title="No matching admin accounts"
              description="No institutional administrator, principal, or HOD accounts matched your query."
              actionLabel="Reset filters"
              onAction={resetFilters}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-5">Account Holder</TableHead>
                  <TableHead className="px-5">Role</TableHead>
                  <TableHead className="px-5">Department</TableHead>
                  <TableHead className="px-5">Phone</TableHead>
                  <TableHead className="px-5">Status</TableHead>
                  <TableHead className="px-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStaff.map((acc) => (
                  <TableRow
                    key={acc.id}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('button, a, input, [role="menuitem"]')) return;
                      setDrawerStaff(acc);
                    }}
                    className="cursor-pointer"
                  >
                    <TableCell className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => setDrawerStaff(acc)}
                        className="group flex cursor-pointer items-center gap-3 text-left"
                      >
                        <AvatarMonogram name={acc.name} size="sm" tone="accent" />
                        <div>
                          <p className="font-semibold text-slate-900 transition-colors group-hover:text-[#1a73e8]">
                            {acc.name}
                          </p>
                          <p className="text-[11px] text-slate-500">{acc.email}</p>
                        </div>
                      </button>
                    </TableCell>
                    <TableCell className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-[#eef5ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#1d4ed8]">
                        <ShieldCheck className="h-3 w-3" />
                        {ROLE_LABEL[acc.role] ?? acc.role}
                      </span>
                    </TableCell>
                    <TableCell className="px-5 py-3.5 font-medium text-slate-700">
                      {acc.departmentCode ?? 'Institution-wide'}
                    </TableCell>
                    <TableCell className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                      {acc.phone ?? '—'}
                    </TableCell>
                    <TableCell className="px-5 py-3.5">
                      <StatusTag status={acc.active ? 'Active' : 'Inactive'} />
                    </TableCell>
                    <TableCell className="px-5 py-3.5 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setDrawerStaff(acc)}
                        className="text-xs font-medium text-[#1a73e8] hover:text-[#1558b0]"
                      >
                        View profile
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )
        ) : paginated.length === 0 ? (
          <EmptyState
            title="No matching students"
            description="Adjust your search query or clear the active department, year, or status filters."
            actionLabel="Reset filters"
            onAction={resetFilters}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 px-5">
                  <Checkbox
                    aria-label="Select all students on page"
                    checked={allOnPageSelected}
                    onCheckedChange={() => toggleSelectAllPage()}
                  />
                </TableHead>
                <TableHead className="px-4">Student</TableHead>
                <TableHead className="px-4">Roll / Student ID</TableHead>
                <TableHead className="px-4">Department</TableHead>
                <TableHead className="px-4">Year</TableHead>
                <TableHead className="px-4">Account Status</TableHead>
                <TableHead className="px-4">Joined Date</TableHead>
                <TableHead className="px-5 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((s) => (
                <TableRow
                  key={s.id}
                  onClick={(e) => {
                    if (
                      (e.target as HTMLElement).closest(
                        'button, a, input, [role="checkbox"], [role="menuitem"]',
                      )
                    ) {
                      return;
                    }
                    setDrawerStudent(s);
                  }}
                  className="cursor-pointer"
                >
                  <TableCell className="px-5 py-3">
                    <Checkbox
                      aria-label={`Select ${s.name}`}
                      checked={selectedIds.includes(s.id)}
                      onCheckedChange={() => toggleRow(s.id)}
                    />
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setDrawerStudent(s)}
                      className="group flex cursor-pointer items-center gap-3 text-left"
                    >
                      <AvatarMonogram name={s.name} size="sm" tone="accent" />
                      <div>
                        <p className="font-semibold text-slate-900 transition-colors group-hover:text-[#1a73e8]">
                          {s.name}
                        </p>
                        <p className="text-[11px] text-slate-500">{s.email}</p>
                      </div>
                    </button>
                  </TableCell>
                  <TableCell className="px-4 py-3 font-mono font-medium text-slate-700">
                    {s.studentId}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {s.departmentCode}
                    </span>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-slate-600 tabular-nums">
                    Year {s.year}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <StatusTag status={s.status} />
                  </TableCell>
                  <TableCell className="px-4 py-3 text-slate-500 tabular-nums">
                    {formatDisplayDate(s.joinedDate)}
                  </TableCell>
                  <TableCell className="px-5 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Actions for ${s.name}`}
                          />
                        }
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem
                          onClick={() => setDrawerStudent(s)}
                          className="text-xs"
                        >
                          View profile
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => openEditModal(s)}
                          className="text-xs"
                        >
                          Edit details
                        </DropdownMenuItem>
                        {s.status !== 'Active' && (
                          <DropdownMenuItem
                            onClick={() => void setStudentStatus(s.id, 'Active')}
                            className="text-xs text-emerald-700"
                          >
                            Activate account
                          </DropdownMenuItem>
                        )}
                        {s.status !== 'Suspended' && (
                          <DropdownMenuItem
                            onClick={() => void setStudentStatus(s.id, 'Suspended')}
                            className="text-xs text-amber-700"
                          >
                            Suspend account
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => void deleteStudents([s.id])}
                          className="text-xs"
                        >
                          Delete student
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {activeTab !== 'admins' && (
          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            itemLabel="students"
            onPageChange={setPage}
          />
        )}
      </Card>

      {/* Add / Edit Student Dialog */}
      <Dialog
        open={effectiveAddModalOpen}
        onOpenChange={(open) => {
          if (!open) closeAddModal();
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingStudent ? 'Edit student account' : 'Add student account'}
            </DialogTitle>
            <DialogDescription>
              Provision institutional portal credentials and department enrollment.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveStudent} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="stu-name" className="text-xs">
                Full name
              </Label>
              <Input
                id="stu-name"
                type="text"
                value={formState.name}
                onChange={(e) => setFormState((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Karthikeya"
              />
              {formErrors.name && <p className="text-xs text-rose-600">{formErrors.name}</p>}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="stu-email" className="text-xs">
                  Institutional email
                </Label>
                <Input
                  id="stu-email"
                  type="email"
                  value={formState.email}
                  onChange={(e) => setFormState((f) => ({ ...f, email: e.target.value }))}
                  placeholder="name@student.buildx.edu"
                />
                {formErrors.email && <p className="text-xs text-rose-600">{formErrors.email}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="stu-id" className="text-xs">
                  Student ID
                </Label>
                <Input
                  id="stu-id"
                  type="text"
                  value={formState.studentId}
                  onChange={(e) => setFormState((f) => ({ ...f, studentId: e.target.value }))}
                  placeholder="BX2026CS101"
                  className="font-mono"
                />
                {formErrors.studentId && (
                  <p className="text-xs text-rose-600">{formErrors.studentId}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="stu-dept" className="text-xs">
                  Department
                </Label>
                <Select
                  value={formState.departmentCode}
                  onValueChange={(v) => v && setFormState((f) => ({ ...f, departmentCode: v }))}
                >
                  <SelectTrigger id="stu-dept" className="w-full">
                    <SelectValue>{formState.departmentCode}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {state.departments.map((d) => (
                      <SelectItem key={d.id} value={d.code}>
                        {d.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="stu-year" className="text-xs">
                  Academic year
                </Label>
                <Select
                  value={String(formState.year)}
                  onValueChange={(v) =>
                    v && setFormState((f) => ({ ...f, year: Number(v) as 1 | 2 | 3 | 4 }))
                  }
                >
                  <SelectTrigger id="stu-year" className="w-full">
                    <SelectValue>{`Year ${formState.year}`}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Year 1</SelectItem>
                    <SelectItem value="2">Year 2</SelectItem>
                    <SelectItem value="3">Year 3</SelectItem>
                    <SelectItem value="4">Year 4</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="stu-status" className="text-xs">
                  Status
                </Label>
                <Select
                  value={formState.status}
                  onValueChange={(v) =>
                    v && setFormState((f) => ({ ...f, status: v as AccountStatus }))
                  }
                >
                  <SelectTrigger id="stu-status" className="w-full">
                    <SelectValue>{formState.status}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                    <SelectItem value="Suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="stu-phone" className="text-xs">
                  Phone number <span className="text-rose-600">*</span>
                </Label>
                <Input
                  id="stu-phone"
                  type="tel"
                  required
                  value={formState.phone}
                  onChange={(e) => setFormState((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="+91 98450 00000"
                />
                {formErrors.phone && <p className="text-xs text-rose-600">{formErrors.phone}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="stu-gpa" className="text-xs">
                  Current CGPA
                </Label>
                <Input
                  id="stu-gpa"
                  type="text"
                  value={formState.gpa}
                  onChange={(e) => setFormState((f) => ({ ...f, gpa: e.target.value }))}
                  placeholder="8.5"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeAddModal}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="text-xs">
                {saving
                  ? 'Saving…'
                  : editingStudent
                    ? 'Save changes'
                    : 'Create student'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Student Profile Drawer */}
      <Dialog
        open={Boolean(drawerStudent)}
        onOpenChange={(open) => !open && setDrawerStudent(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader className="border-b border-slate-100 pb-4">
            <DialogTitle>{drawerStudent?.name ?? 'Student profile'}</DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {drawerStudent?.studentId}
            </DialogDescription>
          </DialogHeader>

          {drawerStudent && (
            <div className="space-y-6 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <AvatarMonogram name={drawerStudent.name} size="lg" tone="accent" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{drawerStudent.name}</p>
                    <p className="text-xs text-slate-500">{drawerStudent.email}</p>
                  </div>
                </div>
                <StatusTag status={drawerStudent.status} />
              </div>

              <StudentRecord key={drawerStudent.id} studentId={drawerStudent.id} />

              <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-[#f8faff] text-xs">
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Student ID</dt>
                  <dd className="font-mono font-medium text-slate-900">{drawerStudent.studentId}</dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Email ID</dt>
                  <dd className="break-all font-medium text-slate-900">{drawerStudent.email}</dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Phone Number</dt>
                  <dd className="font-mono font-medium text-slate-900">
                    {canSeePhone ? drawerStudent.phone || 'Not provided' : 'Restricted (Admins Only)'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Department</dt>
                  <dd className="font-medium text-slate-900">{drawerStudent.departmentCode}</dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Enrollment Year</dt>
                  <dd className="font-medium text-slate-900">Year {drawerStudent.year}</dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Current CGPA</dt>
                  <dd className="font-mono font-medium text-slate-900">{drawerStudent.gpa ?? 'Not provided'}</dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Submitted Projects</dt>
                  <dd className="font-mono font-medium text-slate-900">
                    {drawerStudent.projectsCount}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Joined</dt>
                  <dd className="font-medium text-slate-900">
                    {formatDisplayDate(drawerStudent.joinedDate)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const s = drawerStudent;
                    setDrawerStudent(null);
                    openEditModal(s);
                  }}
                  className="flex-1 text-xs"
                >
                  Edit profile
                </Button>
                <Button
                  type="button"
                  onClick={async () => {
                    const next: AccountStatus =
                      drawerStudent.status === 'Active' ? 'Suspended' : 'Active';
                    const ok = await setStudentStatus(drawerStudent.id, next);
                    if (ok) {
                      setDrawerStudent({ ...drawerStudent, status: next });
                    }
                  }}
                  className="flex-1 text-xs"
                >
                  {drawerStudent.status === 'Active' ? 'Suspend account' : 'Activate account'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Staff / Institutional Account Profile Drawer */}
      <Sheet
        open={Boolean(drawerStaff)}
        onOpenChange={(open) => !open && setDrawerStaff(null)}
      >
        <SheetContent side="right" className="sm:max-w-md">
          <SheetHeader className="border-b border-slate-100 pb-4">
            <SheetTitle>{drawerStaff?.name ?? 'Account profile'}</SheetTitle>
            <SheetDescription className="text-xs">
              {drawerStaff ? ROLE_LABEL[drawerStaff.role] ?? drawerStaff.role : ''}
            </SheetDescription>
          </SheetHeader>

          {drawerStaff && (
            <div className="space-y-6 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <AvatarMonogram name={drawerStaff.name} size="lg" tone="accent" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{drawerStaff.name}</p>
                    <p className="text-xs text-slate-500">{drawerStaff.email}</p>
                  </div>
                </div>
                <StatusTag status={drawerStaff.active ? 'Active' : 'Inactive'} />
              </div>

              <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-[#f8faff] text-xs">
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Role</dt>
                  <dd className="font-medium text-slate-900">
                    {ROLE_LABEL[drawerStaff.role] ?? drawerStaff.role}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Email ID</dt>
                  <dd className="break-all font-medium text-slate-900">{drawerStaff.email}</dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Phone Number</dt>
                  <dd className="font-mono font-medium text-slate-900">
                    {drawerStaff.phone ?? '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Department</dt>
                  <dd className="font-medium text-slate-900">
                    {drawerStaff.departmentCode ?? 'Institution-wide'}
                  </dd>
                </div>
                {drawerStaff.title && (
                  <div className="flex justify-between gap-4 px-4 py-3">
                    <dt className="text-slate-500">Designation</dt>
                    <dd className="text-right font-medium text-slate-900">{drawerStaff.title}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">Joined</dt>
                  <dd className="font-medium text-slate-900">
                    {formatDisplayDate(drawerStaff.createdAt)}
                  </dd>
                </div>
              </dl>

              {isSuperAdmin && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={lifecycleBusy}
                      onClick={() => void handleAccountLifecycle(drawerStaff, 'send_invite')}
                      className="flex-1 text-xs"
                    >
                      Send Auth Invite
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={lifecycleBusy}
                      onClick={() => void handleAccountLifecycle(drawerStaff, 'send_password_reset')}
                      className="flex-1 text-xs"
                    >
                      Reset Password
                    </Button>
                  </div>
                  <Button
                    type="button"
                    variant={drawerStaff.active ? 'outline' : 'default'}
                    disabled={lifecycleBusy}
                    onClick={() => void handleAccountLifecycle(drawerStaff, 'toggle_active')}
                    className="w-full text-xs"
                  >
                    {drawerStaff.active ? 'Deactivate Account' : 'Reactivate Account'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Provision Institutional Account Modal (Super Admin Only) */}
      <Dialog open={provisionOpen} onOpenChange={setProvisionOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-base">
              Provision Institutional Account
            </DialogTitle>
            <DialogDescription className="text-xs">
              Pre-provision an institutional profile across any BuildX role and optionally dispatch a Supabase Auth email invitation.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleProvisionAccount} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prov-name" className="text-xs">
                  Full Name
                </Label>
                <Input
                  id="prov-name"
                  required
                  value={provisionForm.name}
                  onChange={(e) => setProvisionForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Dr. Surya"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prov-email" className="text-xs">
                  Institutional Email
                </Label>
                <Input
                  id="prov-email"
                  type="email"
                  required
                  value={provisionForm.email}
                  onChange={(e) => setProvisionForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="surya@buildx.edu"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prov-role" className="text-xs">
                  Role
                </Label>
                <Select
                  value={provisionForm.role}
                  onValueChange={(v) => v && setProvisionForm((f) => ({ ...f, role: v as RoleId }))}
                >
                  <SelectTrigger id="prov-role" className="w-full text-xs">
                    <SelectValue>{ROLE_LABEL[provisionForm.role] ?? provisionForm.role}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="super_admin">Super Admin</SelectItem>
                    <SelectItem value="admin">Platform Admin</SelectItem>
                    <SelectItem value="principal">Principal</SelectItem>
                    <SelectItem value="hod">Department HOD</SelectItem>
                    <SelectItem value="organization_lead">Organization Lead</SelectItem>
                    <SelectItem value="domain_lead">Domain Lead</SelectItem>
                    <SelectItem value="student">Student</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prov-dept" className="text-xs">
                  Department Scope
                </Label>
                <Select
                  value={provisionForm.departmentCode}
                  onValueChange={(v) =>
                    v && setProvisionForm((f) => ({ ...f, departmentCode: v }))
                  }
                >
                  <SelectTrigger id="prov-dept" className="w-full text-xs">
                    <SelectValue>
                      {provisionForm.departmentCode === 'none'
                        ? 'Institution-wide'
                        : provisionForm.departmentCode}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Institution-wide</SelectItem>
                    {state.departments.map((d) => (
                      <SelectItem key={d.id} value={d.code}>
                        {d.code} — {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prov-title" className="text-xs">
                  Designation / Title
                </Label>
                <Input
                  id="prov-title"
                  value={provisionForm.title}
                  onChange={(e) => setProvisionForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Optional title"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prov-phone" className="text-xs">
                  Contact Number
                </Label>
                <Input
                  id="prov-phone"
                  value={provisionForm.phone}
                  onChange={(e) => setProvisionForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="+91 ..."
                />
              </div>
              {(provisionForm.role === 'organization_lead' ||
                provisionForm.role === 'domain_lead') && (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="prov-org" className="text-xs">
                    Organization Assignment (Optional)
                  </Label>
                  <select
                    id="prov-org"
                    value={provisionForm.organizationId}
                    onChange={(e) =>
                      setProvisionForm((f) => ({ ...f, organizationId: e.target.value }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="none">Select Organization Later</option>
                    {organizationsList.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.code} — {org.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <Checkbox
                checked={provisionForm.sendInvite}
                onCheckedChange={(c) =>
                  setProvisionForm((f) => ({ ...f, sendInvite: Boolean(c) }))
                }
              />
              Dispatch Supabase Auth email invitation / activation link
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setProvisionOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={provisioning} className="text-xs">
                {provisioning ? 'Provisioning…' : 'Provision Account'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
