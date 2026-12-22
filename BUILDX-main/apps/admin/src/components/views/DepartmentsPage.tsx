'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  GraduationCap,
  LayoutGrid,
  List,
  MinusCircle,
  MoreHorizontal,
  Plus,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input, Label, Progress } from '@/components/ui/input-primitives';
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
import { useBuildX } from '@/context/BuildXContext';
import { validateDepartmentInput } from '@/lib/analytics';
import { DirectoryPersonPicker } from '@/components/common/DirectoryPersonPicker';
import {
  AvatarMonogram,
  EmptyState,
  PageHeroBanner,
  StatusTag,
  SummaryStatCard,
} from '@/components/common/UiPrimitives';
import type { Department, DepartmentStatus, UserAccount } from '@/types/buildx';

export function DepartmentsPage() {
  const { state, addDepartment, assignHod, toggleDepartmentStatus } = useBuildX();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DepartmentStatus>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const [addOpen, setAddOpen] = useState(false);
  const [hodTarget, setHodTarget] = useState<Department | null>(null);
  const [detailDept, setDetailDept] = useState<Department | null>(null);

  const [savingDept, setSavingDept] = useState(false);
  const [savingHod, setSavingHod] = useState(false);

  const [deptForm, setDeptForm] = useState({
    code: '',
    name: '',
    establishedYear: 2024,
    building: '',
    hodName: '',
    hodEmail: '',
  });
  const [deptErrors, setDeptErrors] = useState<Record<string, string>>({});
  const [hodForm, setHodForm] = useState({ hodName: '', hodEmail: '' });
  const [hodError, setHodError] = useState('');
  const [staffAccounts, setStaffAccounts] = useState<UserAccount[]>([]);
  const [staffLoaded, setStaffLoaded] = useState(false);

  useEffect(() => {
    if ((!hodTarget && !addOpen) || staffLoaded) return;
    let active = true;
    fetch('/api/auth/accounts?mode=all', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { accounts: [] }))
      .then((data: { accounts?: UserAccount[] }) => {
        if (!active) return;
        setStaffAccounts((data.accounts ?? []).filter((a) => a.role !== 'student'));
        setStaffLoaded(true);
      })
      .catch(() => {
        if (active) setStaffLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [hodTarget, addOpen, staffLoaded]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.departments.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (
        q &&
        !d.name.toLowerCase().includes(q) &&
        !d.code.toLowerCase().includes(q) &&
        !(d.hodName ?? '').toLowerCase().includes(q) &&
        !(d.hodEmail ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.departments, query, statusFilter]);

  const totalDepartments = state.departments.length;
  const activeDepartments = state.departments.filter((d) => d.status === 'Active').length;
  const inactiveDepartments = totalDepartments - activeDepartments;
  const assignedHods = state.departments.filter((d) => Boolean(d.hodName)).length;
  const maxStudents = Math.max(1, ...state.departments.map((d) => d.studentCount));

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateDepartmentInput({
      code: deptForm.code,
      name: deptForm.name,
      establishedYear: Number(deptForm.establishedYear),
    });
    if (!val.valid) {
      setDeptErrors(val.errors);
      return;
    }
    setSavingDept(true);
    const ok = await addDepartment({
      code: deptForm.code.trim().toUpperCase(),
      name: deptForm.name.trim(),
      establishedYear: Number(deptForm.establishedYear),
      building: deptForm.building.trim() || 'Academic Block A',
      hodName: deptForm.hodName.trim() || null,
      hodEmail: deptForm.hodEmail.trim() || null,
      studentCount: 0,
      projectCount: 0,
      status: 'Active',
    });
    setSavingDept(false);
    if (ok) {
      setAddOpen(false);
      setDeptForm({
        code: '',
        name: '',
        establishedYear: 2024,
        building: '',
        hodName: '',
        hodEmail: '',
      });
    }
  };

  const handleAssignHod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hodTarget) return;
    if (
      !hodForm.hodName.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(hodForm.hodEmail.trim())
    ) {
      setHodError('Enter both HOD name and a valid institutional email address.');
      return;
    }
    setSavingHod(true);
    const ok = await assignHod(hodTarget.id, hodForm.hodName.trim(), hodForm.hodEmail.trim());
    setSavingHod(false);
    if (ok) {
      setHodTarget(null);
      setHodError('');
    }
  };

  const openHodAssignment = (dept: Department) => {
    setHodTarget(dept);
    setHodForm({ hodName: dept.hodName ?? '', hodEmail: dept.hodEmail ?? '' });
    setHodError('');
  };

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title="Departments & HODs"
        description="Manage college departments, Head of Department (HOD) assignments, and student capacity."
        illustrationSrc="/assets/campus_building_wide.png"
        illustrationAlt="College Campus"
      />

      <section
        aria-label="Department summary metrics"
        className="grid grid-cols-2 gap-3.5 xl:grid-cols-4"
      >
        <SummaryStatCard
          label="Total Departments"
          value={totalDepartments}
          sublabel="Academic departments"
          icon={Building2}
          tone="blue"
          active={statusFilter === 'all'}
          onClick={() => setStatusFilter('all')}
        />
        <SummaryStatCard
          label="Assigned HODs"
          value={`${assignedHods} / ${totalDepartments}`}
          sublabel="Department leadership"
          icon={UserCheck}
          tone="indigo"
        />
        <SummaryStatCard
          label="Active Departments"
          value={activeDepartments}
          sublabel="Currently operational"
          icon={CheckCircle2}
          tone="emerald"
          active={statusFilter === 'Active'}
          onClick={() => setStatusFilter('Active')}
        />
        <SummaryStatCard
          label="Inactive Departments"
          value={inactiveDepartments}
          sublabel="Currently disabled"
          icon={MinusCircle}
          tone="rose"
          active={statusFilter === 'Inactive'}
          onClick={() => setStatusFilter('Inactive')}
        />
      </section>

      {/* Search, Filters & View Mode Toolbar */}
      <Card className="py-0">
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="text"
              aria-label="Search departments"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search department or HOD..."
              className="h-9 rounded-xl border-slate-200 bg-[#f8faff] pl-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              value={statusFilter}
              onValueChange={(v) => v && setStatusFilter(v as 'all' | DepartmentStatus)}
            >
              <SelectTrigger aria-label="Filter status" className="h-9 w-36 rounded-xl bg-white text-xs">
                <SelectValue>{statusFilter === 'all' ? 'All Status' : statusFilter}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>

            <div className="inline-flex rounded-xl border border-slate-200 bg-[#f4f7fc] p-1">
              <Button
                type="button"
                variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                size="sm"
                aria-label="Grid View"
                onClick={() => setViewMode('grid')}
                className={`h-7 gap-1.5 rounded-lg px-2.5 text-xs ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#1d4ed8] shadow-xs font-semibold'
                    : 'text-slate-600'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Grid View
              </Button>
              <Button
                type="button"
                variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                size="sm"
                aria-label="Table View"
                onClick={() => setViewMode('table')}
                className={`h-7 gap-1.5 rounded-lg px-2.5 text-xs ${
                  viewMode === 'table'
                    ? 'bg-white text-[#1d4ed8] shadow-xs font-semibold'
                    : 'text-slate-600'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Table View
              </Button>
            </div>

            <Button
              type="button"
              onClick={() => {
                setDeptErrors({});
                setAddOpen(true);
              }}
              className="h-9 gap-1.5 px-3.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Department
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Content */}
      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="No departments found"
            description="No academic departments matched your search or status filter."
            actionLabel="Reset filters"
            onAction={() => {
              setQuery('');
              setStatusFilter('all');
            }}
          />
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((dept) => {
            const pct = Math.max(8, Math.round((dept.studentCount / maxStudents) * 100));
            return (
              <Card
                key={dept.id}
                className="group overflow-hidden py-0 transition-colors hover:border-blue-300/80"
              >
                <CardContent className="flex h-full flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-flex rounded-lg border border-blue-200/80 bg-[#eef5ff] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#1d4ed8]">
                          {dept.code}
                        </span>
                        <h2 className="mt-2.5 font-display text-base font-bold text-slate-900">
                          {dept.name}
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                          Established {dept.establishedYear} · {dept.building}
                        </p>
                      </div>

                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Actions for ${dept.name}`}
                            />
                          }
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            onClick={() => openHodAssignment(dept)}
                            className="text-xs"
                          >
                            {dept.hodName ? 'Change HOD' : 'Assign HOD'}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => void toggleDepartmentStatus(dept.id)}
                            className="text-xs"
                          >
                            {dept.status === 'Active' ? 'Set Inactive' : 'Set Active'}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    <div className="mt-4 rounded-xl border border-blue-100 bg-[#f6f9ff] p-3.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-semibold text-slate-600">
                          Head of Department
                        </p>
                        <GraduationCap className="h-4 w-4 text-[#1a73e8]" />
                      </div>
                      {dept.hodName ? (
                        <div className="mt-2.5 flex items-center gap-3">
                          <AvatarMonogram name={dept.hodName} size="sm" tone="accent" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {dept.hodName}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              {dept.hodEmail}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-dashed border-amber-300 bg-amber-50/80 p-2.5">
                          <p className="text-xs font-medium text-amber-800">No HOD assigned</p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openHodAssignment(dept)}
                            className="h-7 bg-white px-2.5 text-xs text-amber-800 hover:bg-amber-100"
                          >
                            Assign HOD
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-slate-100 bg-[#f8faff] p-3">
                        <div className="flex items-center gap-2">
                          <Users className="h-3.5 w-3.5 text-[#1a73e8]" />
                          <p className="text-[11px] font-medium text-slate-500">Students</p>
                        </div>
                        <p className="mt-1.5 font-display text-lg font-bold text-slate-900 tabular-nums">
                          {dept.studentCount}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-[#f8faff] p-3">
                        <div className="flex items-center gap-2">
                          <LayoutGrid className="h-3.5 w-3.5 text-[#1a73e8]" />
                          <p className="text-[11px] font-medium text-slate-500">Projects</p>
                        </div>
                        <p className="mt-1.5 font-display text-lg font-bold text-slate-900 tabular-nums">
                          {dept.projectCount}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-slate-500">Enrollment Share</span>
                        <span className="font-semibold text-[#1d4ed8] tabular-nums">{pct}%</span>
                      </div>
                      <Progress value={pct} />
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
                    <StatusTag status={dept.status} />
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openHodAssignment(dept)}
                        className="text-xs font-medium text-slate-600 hover:text-[#1a73e8] cursor-pointer"
                      >
                        {dept.hodName ? 'Update HOD' : 'Assign HOD'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailDept(dept)}
                        className="text-xs font-semibold text-[#1a73e8] hover:underline cursor-pointer"
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-5"># / Code</TableHead>
                <TableHead className="px-4">Department</TableHead>
                <TableHead className="px-4">HOD</TableHead>
                <TableHead className="px-4">Students</TableHead>
                <TableHead className="px-4">Projects</TableHead>
                <TableHead className="px-4">Status</TableHead>
                <TableHead className="px-5 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="px-5 py-3.5">
                    <span className="rounded-lg border border-blue-200/80 bg-[#eef5ff] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1d4ed8]">
                      {d.code}
                    </span>
                  </TableCell>
                  <TableCell className="px-4 py-3.5">
                    <p className="font-semibold text-slate-900">{d.name}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Est. {d.establishedYear} · {d.building}
                    </p>
                  </TableCell>
                  <TableCell className="px-4 py-3.5">
                    {d.hodName ? (
                      <div className="flex items-center gap-2.5">
                        <AvatarMonogram name={d.hodName} size="sm" tone="accent" />
                        <div>
                          <p className="font-medium text-slate-900">{d.hodName}</p>
                          <p className="text-[11px] text-slate-500">{d.hodEmail}</p>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openHodAssignment(d)}
                        className="text-xs font-semibold text-amber-700 underline cursor-pointer"
                      >
                        Assign HOD
                      </button>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 font-semibold text-slate-800 tabular-nums">
                    {d.studentCount}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 font-semibold text-slate-800 tabular-nums">
                    {d.projectCount}
                  </TableCell>
                  <TableCell className="px-4 py-3.5">
                    <StatusTag status={d.status} />
                  </TableCell>
                  <TableCell className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openHodAssignment(d)}
                        className="h-7 px-2.5 text-[11px]"
                      >
                        {d.hodName ? 'Edit HOD' : 'Assign HOD'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setDetailDept(d)}
                        className="h-7 px-2.5 text-[11px] font-semibold text-[#1a73e8]"
                      >
                        View Details
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="border-t border-slate-100 px-5 py-3">
            <p className="text-xs text-slate-500">
              Showing <span className="font-semibold text-slate-900">{filtered.length}</span> departments
            </p>
          </div>
        </Card>
      )}

      {/* Add Department Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Academic Department</DialogTitle>
            <DialogDescription className="text-xs">
              Register a new department and assign its HOD.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateDept} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="dep-code" className="text-xs font-semibold">
                  Department Code
                </Label>
                <Input
                  id="dep-code"
                  type="text"
                  value={deptForm.code}
                  onChange={(e) => setDeptForm((f) => ({ ...f, code: e.target.value }))}
                  placeholder="ROBO"
                  className="font-mono uppercase"
                />
                {deptErrors.code && <p className="text-xs text-rose-600">{deptErrors.code}</p>}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="dep-name" className="text-xs font-semibold">
                  Department Name
                </Label>
                <Input
                  id="dep-name"
                  type="text"
                  value={deptForm.name}
                  onChange={(e) => setDeptForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Robotics & Autonomous Systems"
                />
                {deptErrors.name && <p className="text-xs text-rose-600">{deptErrors.name}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dep-year" className="text-xs font-semibold">
                  Established Year
                </Label>
                <Input
                  id="dep-year"
                  type="number"
                  value={deptForm.establishedYear}
                  onChange={(e) =>
                    setDeptForm((f) => ({ ...f, establishedYear: Number(e.target.value) }))
                  }
                  className="tabular-nums"
                />
                {deptErrors.establishedYear && (
                  <p className="text-xs text-rose-600">{deptErrors.establishedYear}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dep-building" className="text-xs font-semibold">
                  Location / Block
                </Label>
                <Input
                  id="dep-building"
                  type="text"
                  value={deptForm.building}
                  onChange={(e) => setDeptForm((f) => ({ ...f, building: e.target.value }))}
                  placeholder="Innovation Hub, Floor 2"
                />
              </div>
            </div>

            <DirectoryPersonPicker
              label="Select Existing Faculty / Account (Optional)"
              placeholder="Search staff by name, email, role, or dept..."
              accounts={staffAccounts}
              selectedHint={deptForm.hodEmail ? `${deptForm.hodName} (${deptForm.hodEmail})` : null}
              onSelectAccount={(acc) => {
                setDeptForm((f) => ({ ...f, hodName: acc.name, hodEmail: acc.email }));
              }}
              onClear={() => {
                setDeptForm((f) => ({ ...f, hodName: '', hodEmail: '' }));
              }}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dep-hod" className="text-xs font-semibold">
                  HOD Name
                </Label>
                <Input
                  id="dep-hod"
                  type="text"
                  value={deptForm.hodName}
                  onChange={(e) => setDeptForm((f) => ({ ...f, hodName: e.target.value }))}
                  placeholder="Dr. Vigneshwaran"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dep-hod-email" className="text-xs font-semibold">
                  HOD Email
                </Label>
                <Input
                  id="dep-hod-email"
                  type="email"
                  value={deptForm.hodEmail}
                  onChange={(e) => setDeptForm((f) => ({ ...f, hodEmail: e.target.value }))}
                  placeholder="vigneshwaran@buildx.edu"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingDept}>
                {savingDept ? 'Creating…' : 'Create Department'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assign HOD Dialog */}
      <Dialog
        open={Boolean(hodTarget)}
        onOpenChange={(open) => !open && setHodTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Head of Department</DialogTitle>
            <DialogDescription className="text-xs">
              {hodTarget?.code ?? ''} · {hodTarget?.name ?? ''}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssignHod} className="space-y-4">
            <DirectoryPersonPicker
              label="Select Existing Faculty / HOD Account (Optional)"
              placeholder="Search faculty or HOD by name, email, or dept..."
              accounts={staffAccounts}
              selectedHint={hodForm.hodEmail ? `${hodForm.hodName} (${hodForm.hodEmail})` : null}
              onSelectAccount={(acc) => {
                setHodForm({ hodName: acc.name, hodEmail: acc.email });
                setHodError('');
              }}
              onClear={() => setHodForm({ hodName: '', hodEmail: '' })}
            />
            <div className="space-y-1.5">
              <Label htmlFor="hod-name" className="text-xs font-semibold">
                Faculty Name
              </Label>
              <Input
                id="hod-name"
                type="text"
                value={hodForm.hodName}
                onChange={(e) => setHodForm((f) => ({ ...f, hodName: e.target.value }))}
                placeholder="Dr. Narayanan"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hod-email" className="text-xs font-semibold">
                Faculty Email
              </Label>
              <Input
                id="hod-email"
                type="email"
                value={hodForm.hodEmail}
                onChange={(e) => setHodForm((f) => ({ ...f, hodEmail: e.target.value }))}
                placeholder="narayanan@buildx.edu"
              />
            </div>
            {hodError && <p className="text-xs text-rose-600">{hodError}</p>}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setHodTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingHod}>
                {savingHod ? 'Saving…' : 'Save Assignment'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Department Details Sheet */}
      <Sheet
        open={Boolean(detailDept)}
        onOpenChange={(open) => !open && setDetailDept(null)}
      >
        <SheetContent side="right" className="sm:max-w-md">
          <SheetHeader className="border-b border-slate-100 pb-4">
            <SheetTitle>{detailDept?.name ?? 'Department'}</SheetTitle>
            <SheetDescription className="text-xs">
              {detailDept ? `${detailDept.code} · Established ${detailDept.establishedYear}` : ''}
            </SheetDescription>
          </SheetHeader>
          {detailDept && (
            <div className="space-y-5 p-4">
              <div className="flex items-center justify-between">
                <StatusTag status={detailDept.status} />
                <span className="text-xs text-slate-500">{detailDept.building}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-blue-100 bg-[#f4f7fc] p-4">
                  <Users className="h-5 w-5 text-[#1a73e8]" />
                  <p className="mt-2.5 text-xs text-slate-500">Students</p>
                  <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {detailDept.studentCount}
                  </p>
                </div>
                <div className="rounded-xl border border-blue-100 bg-[#f4f7fc] p-4">
                  <LayoutGrid className="h-5 w-5 text-[#1a73e8]" />
                  <p className="mt-2.5 text-xs text-slate-500">Projects</p>
                  <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {detailDept.projectCount}
                  </p>
                </div>
              </div>
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-[#1a73e8]" />
                  <h3 className="text-sm font-semibold text-slate-900">HOD Information</h3>
                </div>
                <div className="border-t border-slate-100 pt-3">
                  <p className="text-[11px] text-slate-500">Head of Department</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {detailDept.hodName ?? 'Unassigned'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">HOD Email</p>
                  <p className="mt-1 break-all text-xs font-medium text-slate-800">
                    {detailDept.hodEmail ?? '—'}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                onClick={() => {
                  const d = detailDept;
                  setDetailDept(null);
                  openHodAssignment(d);
                }}
                className="h-10 w-full text-xs font-semibold"
              >
                {detailDept.hodName ? 'Reassign HOD' : 'Assign HOD'}
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
