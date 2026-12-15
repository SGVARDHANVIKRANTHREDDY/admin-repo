'use client';

import React, { useMemo, useState } from 'react';
import {
  Building2,
  MoreHorizontal,
  Plus,
  Search,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/controls';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useBuildX } from '@/context/BuildXContext';
import {
  computeDashboardMetrics,
  formatDisplayDate,
  validatePrincipalInput,
} from '@/lib/analytics';
import {
  AvatarMonogram,
  EmptyState,
  PageHeroBanner,
  StatusTag,
  SummaryStatCard,
} from '@/components/common/UiPrimitives';
import type { Principal } from '@/types/buildx';

export function PrincipalsPage() {
  const {
    state,
    addPrincipal,
    updatePrincipal,
    togglePrincipalActive,
    sendPrincipalPasswordReset,
    deletePrincipal,
  } = useBuildX();

  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Principal | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    institution: '',
    phone: '',
    active: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return state.principals;
    return state.principals.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.institution.toLowerCase().includes(q),
    );
  }, [state.principals, query]);

  const totalCount = state.principals.length;
  const activeCount = state.principals.filter((p) => p.active).length;
  const inactiveCount = totalCount - activeCount;
  const institutionsCovered = useMemo(
    () => computeDashboardMetrics(state).institutionsCovered,
    [state],
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', email: '', institution: '', phone: '', active: true });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (p: Principal) => {
    setEditing(p);
    setForm({
      name: p.name,
      email: p.email,
      institution: p.institution,
      phone: p.phone ?? '',
      active: p.active,
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const canSeePhone =
      state.currentUser?.role === 'super_admin' || state.currentUser?.role === 'admin';
    const val = validatePrincipalInput({
      ...form,
      phone: !canSeePhone && editing && !form.phone.trim() ? '9999999999' : form.phone,
    });
    if (!val.valid) {
      setErrors(val.errors);
      return;
    }
    setSaving(true);
    let ok = false;
    if (editing) {
      ok = await updatePrincipal(editing.id, {
        name: form.name.trim(),
        email: form.email.trim(),
        institution: form.institution.trim(),
        ...(canSeePhone ? { phone: form.phone.trim() } : {}),
        active: form.active,
      });
    } else {
      ok = await addPrincipal({
        name: form.name.trim(),
        email: form.email.trim(),
        institution: form.institution.trim(),
        phone: form.phone.trim(),
        active: form.active,
      });
    }
    setSaving(false);
    if (ok) setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title="Principal Accounts"
        description="Manage institutional principal accounts, credentials, and campus access governance."
        illustrationSrc="/assets/graduation_books_cap.png"
        illustrationAlt="Institutional Leadership"
        actions={
          <Button type="button" onClick={openCreate} className="gap-2 text-xs font-semibold">
            <Plus className="h-3.5 w-3.5" />
            Add Principal
          </Button>
        }
      />

      <section
        aria-label="Principal summary metrics"
        className="grid grid-cols-2 gap-3.5 xl:grid-cols-4"
      >
        <SummaryStatCard
          label="Total Principals"
          value={totalCount}
          sublabel="Registered accounts"
          icon={Users}
          tone="blue"
        />
        <SummaryStatCard
          label="Active Accounts"
          value={activeCount}
          sublabel="Currently enabled"
          icon={UserCheck}
          tone="emerald"
        />
        <SummaryStatCard
          label="Inactive"
          value={inactiveCount}
          sublabel="Currently disabled"
          icon={UserX}
          tone="rose"
        />
        <SummaryStatCard
          label="Institutions Covered"
          value={institutionsCovered}
          sublabel="Unique campuses"
          icon={Building2}
          tone="indigo"
        />
      </section>

      <Card className="overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="text"
              aria-label="Search principals"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search principal by name or email..."
              className="h-9 rounded-xl border-slate-200 bg-[#f8faff] pl-9 text-xs"
            />
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            Showing <span className="font-semibold text-slate-900">{filtered.length}</span> accounts
          </p>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No principal accounts found"
            description="No principals matched your search criteria."
            actionLabel="Clear search"
            onAction={() => setQuery('')}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-5">Principal Name</TableHead>
                <TableHead className="px-4">Email</TableHead>
                <TableHead className="px-4">Institution</TableHead>
                <TableHead className="px-4">Phone</TableHead>
                <TableHead className="px-4">Account Status</TableHead>
                <TableHead className="px-4">Created On</TableHead>
                <TableHead className="px-5 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <AvatarMonogram name={p.name} size="sm" tone="accent" />
                      <span className="font-semibold text-slate-900">{p.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3.5 text-slate-600">{p.email}</TableCell>
                  <TableCell className="px-4 py-3.5 font-medium text-slate-800">
                    {p.institution}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 font-mono text-slate-600 tabular-nums">
                    {p.phone ?? 'Restricted'}
                  </TableCell>
                  <TableCell className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <Switch
                        checked={p.active}
                        onCheckedChange={() => void togglePrincipalActive(p.id)}
                        aria-label={`Toggle access for ${p.name}`}
                      />
                      <StatusTag status={p.active ? 'Active' : 'Inactive'} />
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3.5 text-slate-500 tabular-nums">
                    {formatDisplayDate(p.joinedDate)}
                  </TableCell>
                  <TableCell className="px-5 py-3.5 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Actions for ${p.name}`}
                          />
                        }
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={() => openEdit(p)} className="text-xs">
                          Edit account
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => void sendPrincipalPasswordReset(p.id, p.email)}
                          className="text-xs"
                        >
                          Send password reset
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => void deletePrincipal(p.id)}
                          className="text-xs"
                        >
                          Remove account
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? 'Edit Principal Account' : 'Create Principal Account'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Grant institutional oversight access for a campus principal.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="pri-name" className="text-xs font-semibold">
                Full Name
              </Label>
              <Input
                id="pri-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Dr. Raghavendra"
              />
              {errors.name && <p className="text-xs text-rose-600">{errors.name}</p>}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pri-email" className="text-xs font-semibold">
                  Email Address
                </Label>
                <Input
                  id="pri-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="principal@college.edu"
                />
                {errors.email && <p className="text-xs text-rose-600">{errors.email}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pri-phone" className="text-xs font-semibold">
                  Phone
                </Label>
                <Input
                  id="pri-phone"
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="+91 80 2662 4100"
                />
                {errors.phone && <p className="text-xs text-rose-600">{errors.phone}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pri-inst" className="text-xs font-semibold">
                Institution
              </Label>
              <Input
                id="pri-inst"
                type="text"
                value={form.institution}
                onChange={(e) => setForm((f) => ({ ...f, institution: e.target.value }))}
                placeholder="BuildX School of Engineering"
              />
              {errors.institution && (
                <p className="text-xs text-rose-600">{errors.institution}</p>
              )}
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Account'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
