'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  LayoutTemplate,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { CertificateTemplateEditor } from '@/components/certificates/CertificateTemplateEditor';
import {
  PageHeroBanner,
  StatusTag,
  SummaryStatCard,
} from '@/components/common/UiPrimitives';
import {
  DataImportMapper,
  type DataImportConfirmedPayload,
} from '@/components/import/DataImportMapper';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useBuildX } from '@/context/BuildXContext';
import { renderPersonalizedTemplate } from '@/lib/spreadsheet-helpers';
import type {
  CertificateCategory,
  CertificateDeliveryLog,
  CertificateRecord,
  CertificateTemplate,
  CertificateTemplateElement,
  EventRecord,
  EventRegistration,
} from '@/types/buildx';

const CERTIFICATE_CATEGORIES: CertificateCategory[] = [
  'Participation Certificate',
  'Winner Certificate',
  'Runner-up Certificate',
  'Volunteer Certificate',
  'Organizer Certificate',
  'Custom Certificate',
];

interface EligibleParticipant extends EventRegistration {
  alreadyIssuedCode?: string;
}

export function CertificatesPage({ fixedEventId }: { fixedEventId?: string }) {
  const { state, showToast, refreshState } = useBuildX();
  const isStudent = state.currentUser?.role === 'student';
  const canManage =
    state.currentUser?.role === 'super_admin' || state.currentUser?.role === 'admin';

  const [activeTab, setActiveTab] = useState<'generate' | 'issued' | 'templates'>(
    isStudent ? 'issued' : 'generate',
  );
  const [loading, setLoading] = useState(true);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);

  // Bulk Generation State
  const [selectedEventId, setSelectedEventId] = useState<string>(fixedEventId ?? '');
  const [customEventName, setCustomEventName] = useState('BuildX Special Recognition Program');
  const [customEventDate, setCustomEventDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<CertificateCategory>(
    'Participation Certificate',
  );
  const [customCategoryLabel, setCustomCategoryLabel] = useState('');
  const [dataSource, setDataSource] = useState<'event_registrations' | 'spreadsheet_import'>(
    fixedEventId ? 'event_registrations' : 'event_registrations',
  );
  const [participants, setParticipants] = useState<EligibleParticipant[]>([]);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [selectedRegIds, setSelectedRegIds] = useState<string[]>([]);
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [catFilter, setCatFilter] = useState('ALL');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [importedPayload, setImportedPayload] = useState<DataImportConfirmedPayload | null>(null);
  const [regenerateExisting, setRegenerateExisting] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Issued Certificates Filters & Selection
  const [searchQuery, setSearchQuery] = useState('');
  const [validityFilter, setValidityFilter] = useState<'ALL' | 'Valid' | 'Revoked'>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedCertIds, setSelectedCertIds] = useState<string[]>([]);
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [logsDialog, setLogsDialog] = useState<{
    cert: CertificateRecord;
    logs: CertificateDeliveryLog[];
  } | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<CertificateRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [workingBatchAction, setWorkingBatchAction] = useState(false);

  // Template Editor State
  const [editingTemplate, setEditingTemplate] = useState<CertificateTemplate | null | 'new'>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = fixedEventId ? `?eventId=${encodeURIComponent(fixedEventId)}` : '';
      const res = await fetch(`/api/certificates${qs}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        certificates?: CertificateRecord[];
        templates?: CertificateTemplate[];
        events?: EventRecord[];
      };
      setCertificates(data.certificates ?? []);
      setTemplates(data.templates ?? []);
      setEvents(data.events ?? []);
      if (!selectedTemplateId && (data.templates?.length ?? 0) > 0) {
        setSelectedTemplateId(data.templates![0].id);
      }
      if (!selectedEventId && !fixedEventId && (data.events?.length ?? 0) > 0) {
        const preferred =
          data.events!.find((e) => e.id === 'evt-3') ?? data.events![0];
        setSelectedEventId(preferred.id);
      }
    } finally {
      setLoading(false);
    }
  }, [fixedEventId, selectedEventId, selectedTemplateId]);

  useEffect(() => {
    let active = true;
    const qs = fixedEventId ? `?eventId=${encodeURIComponent(fixedEventId)}` : '';
    fetch(`/api/certificates${qs}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            certificates?: CertificateRecord[];
            templates?: CertificateTemplate[];
            events?: EventRecord[];
          } | null,
        ) => {
          if (!active || !data) return;
          setCertificates(data.certificates ?? []);
          setTemplates(data.templates ?? []);
          setEvents(data.events ?? []);
          setSelectedTemplateId((prev) => prev || data.templates?.[0]?.id || '');
          if (!fixedEventId && (data.events?.length ?? 0) > 0) {
            const preferred =
              data.events!.find((e) => e.id === 'evt-3') ?? data.events![0];
            setSelectedEventId((prev) => prev || preferred.id);
          }
          setLoading(false);
        },
      )
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fixedEventId]);

  const fetchEligibleParticipants = useCallback(async () => {
    const evtId = fixedEventId || selectedEventId;
    if (!evtId || !canManage) {
      setParticipants([]);
      return;
    }
    setLoadingParticipants(true);
    try {
      const params = new URLSearchParams({
        eventId: evtId,
        eligible: 'true',
        department: deptFilter,
        category: catFilter,
        onlyMissing: String(onlyMissing),
      });
      const res = await fetch(`/api/certificates?${params.toString()}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as { participants?: EligibleParticipant[] };
        const list = data.participants ?? [];
        setParticipants(list);
        setSelectedRegIds(list.map((p) => p.id));
      } else {
        setParticipants([]);
      }
    } finally {
      setLoadingParticipants(false);
    }
  }, [fixedEventId, selectedEventId, deptFilter, catFilter, onlyMissing, canManage]);

  useEffect(() => {
    const evtId = fixedEventId || selectedEventId;
    if (dataSource !== 'event_registrations' || !evtId || !canManage) return;
    let active = true;
    const params = new URLSearchParams({
      eventId: evtId,
      eligible: 'true',
      department: deptFilter,
      category: catFilter,
      onlyMissing: String(onlyMissing),
    });
    fetch(`/api/certificates?${params.toString()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { participants?: EligibleParticipant[] } | null) => {
        if (!active) return;
        const list = data?.participants ?? [];
        setParticipants(list);
        setSelectedRegIds(list.map((p) => p.id));
        setLoadingParticipants(false);
      })
      .catch(() => {
        if (active) setLoadingParticipants(false);
      });
    return () => {
      active = false;
    };
  }, [dataSource, fixedEventId, selectedEventId, deptFilter, catFilter, onlyMissing, canManage]);

  const activeEvent = useMemo(
    () => events.find((e) => e.id === (fixedEventId || selectedEventId)) ?? null,
    [events, fixedEventId, selectedEventId],
  );

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? templates[0] ?? null,
    [templates, selectedTemplateId],
  );

  const samplePreviewParticipant = useMemo(() => {
    if (dataSource === 'event_registrations') {
      const chosen = participants.find((p) => selectedRegIds.includes(p.id)) ?? participants[0];
      if (!chosen) return null;
      return {
        student_name: chosen.studentName,
        roll_number: chosen.studentRollNumber,
        email: chosen.studentEmail,
        department: chosen.departmentCode,
        event_name: activeEvent?.name ?? customEventName,
        event_date: activeEvent?.eventDate ?? customEventDate,
        certificate_type:
          selectedCategory === 'Custom Certificate' && customCategoryLabel.trim()
            ? customCategoryLabel.trim()
            : selectedCategory,
        certificate_id: chosen.alreadyIssuedCode ?? 'BX-CERT-PREVIEW-001',
      };
    }
    const rec = importedPayload?.records[0];
    if (!rec) return null;
    return {
      student_name: rec.name,
      roll_number: rec.rollNumber || 'N/A',
      email: rec.email,
      department: rec.department || 'GENERAL',
      event_name: activeEvent?.name ?? customEventName,
      event_date: activeEvent?.eventDate ?? customEventDate,
      certificate_type:
        rec.certificateCategory ||
        (selectedCategory === 'Custom Certificate' && customCategoryLabel.trim()
          ? customCategoryLabel.trim()
          : selectedCategory),
      certificate_id: 'BX-CERT-PREVIEW-001',
    };
  }, [
    dataSource,
    participants,
    selectedRegIds,
    importedPayload,
    activeEvent,
    customEventName,
    customEventDate,
    selectedCategory,
    customCategoryLabel,
  ]);

  const handleGenerateBulk = async (sendEmailNow: boolean) => {
    if (!selectedTemplateId) {
      showToast('Select a certificate template first.', 'error');
      return;
    }
    if (dataSource === 'event_registrations' && selectedRegIds.length === 0) {
      showToast('Select at least one eligible participant.', 'error');
      return;
    }
    if (
      dataSource === 'spreadsheet_import' &&
      (!importedPayload || importedPayload.records.length === 0)
    ) {
      showToast('Confirm an Excel/CSV participant list before generating.', 'error');
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch('/api/certificates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: fixedEventId || selectedEventId || undefined,
          eventName: activeEvent?.name ?? customEventName,
          eventDate: activeEvent?.eventDate ?? customEventDate,
          templateId: selectedTemplateId,
          category: selectedCategory,
          customCategoryLabel:
            selectedCategory === 'Custom Certificate' ? customCategoryLabel : undefined,
          source: dataSource,
          registrationIds:
            dataSource === 'event_registrations' ? selectedRegIds : undefined,
          importedRecords:
            dataSource === 'spreadsheet_import' ? importedPayload?.records : undefined,
          regenerate: regenerateExisting,
          sendEmailNow,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        issued?: CertificateRecord[];
        regenerated?: CertificateRecord[];
        skippedDuplicates?: Array<{ email: string; existingCode: string }>;
        deliveryNote?: string;
      };

      if (!res.ok) {
        showToast(data.error ?? 'Failed to generate certificates.', 'error');
        return;
      }

      const issuedCount = data.issued?.length ?? 0;
      const regenCount = data.regenerated?.length ?? 0;
      const skippedCount = data.skippedDuplicates?.length ?? 0;
      showToast(
        `Issued: ${issuedCount}, Regenerated: ${regenCount}, Skipped duplicates: ${skippedCount}. ${data.deliveryNote ?? ''}`,
        issuedCount + regenCount > 0 ? 'success' : 'info',
      );
      await loadData();
      if (dataSource === 'event_registrations') {
        await fetchEligibleParticipants();
      }
      await refreshState();
      setActiveTab('issued');
    } finally {
      setGenerating(false);
    }
  };

  const filteredCertificates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return certificates.filter((c) => {
      if (validityFilter !== 'ALL' && c.validityStatus !== validityFilter) return false;
      if (statusFilter !== 'ALL' && c.distributionStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        c.certificateCode.toLowerCase().includes(q) ||
        c.recipientName.toLowerCase().includes(q) ||
        c.recipientEmail.toLowerCase().includes(q) ||
        c.rollNumber.toLowerCase().includes(q) ||
        c.eventName.toLowerCase().includes(q)
      );
    });
  }, [certificates, searchQuery, validityFilter, statusFilter]);

  const handleBulkZipDownload = async () => {
    const ids =
      selectedCertIds.length > 0
        ? selectedCertIds
        : filteredCertificates.map((c) => c.id);
    if (ids.length === 0) {
      showToast('No certificates selected for ZIP download.', 'error');
      return;
    }
    setWorkingBatchAction(true);
    try {
      const res = await fetch('/api/certificates/zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ certificateIds: ids }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        showToast(data.error ?? 'ZIP download failed.', 'error');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `buildx-certificates-${ids.length}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ZIP archive with ${ids.length} PDF certificate(s).`, 'success');
    } finally {
      setWorkingBatchAction(false);
    }
  };

  const handleBulkSendEmail = async (idsToSend?: string[]) => {
    const ids =
      idsToSend ??
      (selectedCertIds.length > 0
        ? selectedCertIds
        : filteredCertificates.filter((c) => c.validityStatus === 'Valid').map((c) => c.id));
    if (ids.length === 0) {
      showToast('Select valid certificates to send.', 'error');
      return;
    }
    setWorkingBatchAction(true);
    try {
      const res = await fetch('/api/certificates/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ certificateIds: ids }),
      });
      const data = (await res.json()) as { error?: string; deliveryNote?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to distribute certificates.', 'error');
        return;
      }
      showToast(data.deliveryNote ?? 'Certificate distribution processed.', 'success');
      await loadData();
      await refreshState();
    } finally {
      setWorkingBatchAction(false);
    }
  };

  const handleViewDeliveryLogs = async (cert: CertificateRecord) => {
    const res = await fetch(`/api/certificates/${encodeURIComponent(cert.id)}/resend`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { logs: CertificateDeliveryLog[] };
      setLogsDialog({ cert, logs: data.logs ?? [] });
    } else {
      showToast('Failed to load delivery history.', 'error');
    }
  };

  const handleRevokeConfirm = async () => {
    if (!revokeTarget) return;
    if (!revokeReason.trim()) {
      showToast('Please enter a revocation reason.', 'error');
      return;
    }
    const res = await fetch(
      `/api/certificates/${encodeURIComponent(revokeTarget.id)}/revoke`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: revokeReason }),
      },
    );
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error ?? 'Failed to revoke certificate.', 'error');
      return;
    }
    showToast(`Certificate ${revokeTarget.certificateCode} revoked.`, 'success');
    setRevokeTarget(null);
    setRevokeReason('');
    await loadData();
    await refreshState();
  };

  const handleSaveTemplate = async (payload: {
    id?: string;
    name: string;
    description: string;
    backgroundAssetId?: string | null;
    backgroundFileName?: string | null;
    backgroundMimeType?: string | null;
    backgroundPreviewUrl?: string | null;
    elements: CertificateTemplateElement[];
  }) => {
    const isEdit = Boolean(payload.id);
    const url = isEdit
      ? `/api/certificates/templates/${encodeURIComponent(payload.id!)}`
      : '/api/certificates/templates';
    const res = await fetch(url, {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { template?: CertificateTemplate; error?: string };
    if (!res.ok) {
      showToast(data.error ?? 'Failed to save certificate template.', 'error');
      return;
    }
    showToast(
      `Certificate template "${data.template?.name}" saved cleanly.`,
      'success',
    );
    setEditingTemplate(null);
    await loadData();
    if (data.template) setSelectedTemplateId(data.template.id);
  };

  const handleDeleteTemplate = async (id: string) => {
    const res = await fetch(`/api/certificates/templates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      showToast('Failed to delete certificate template.', 'error');
      return;
    }
    showToast('Certificate template removed.', 'success');
    await loadData();
  };

  const stats = useMemo(() => {
    const total = certificates.length;
    const sent = certificates.filter(
      (c) => c.distributionStatus === 'Sent' || c.distributionStatus === 'Delivered',
    ).length;
    const queuedOrGenerated = certificates.filter(
      (c) =>
        c.distributionStatus === 'Generated' ||
        c.distributionStatus === 'Queued' ||
        c.distributionStatus === 'Resend Pending',
    ).length;
    const revoked = certificates.filter((c) => c.validityStatus === 'Revoked').length;
    return { total, sent, queuedOrGenerated, revoked };
  }, [certificates]);

  return (
    <div className="space-y-5">
      {!fixedEventId && (
        <PageHeroBanner
          title={isStudent ? 'My Event Certificates' : 'Certificate Management & Bulk Distribution'}
          description={
            isStudent
              ? 'View, verify, and download official BuildX PDF certificates issued for your attended events.'
              : 'Design visual certificate templates, pull eligible participants or map Excel/CSV sheets, generate personalized PDFs with QR verification, and track email distribution.'
          }
          icon={Award}
          illustrationSrc="/assets/campus_building_wide.png"
        />
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryStatCard
          label="Issued Certificates"
          value={stats.total}
          icon={Award}
          tone="blue"
        />
        <SummaryStatCard
          label="Sent / Distributed"
          value={stats.sent}
          icon={CheckCircle2}
          tone="emerald"
        />
        <SummaryStatCard
          label="Generated / Queued"
          value={stats.queuedOrGenerated}
          icon={Mail}
          tone="amber"
        />
        <SummaryStatCard
          label={isStudent ? 'Verified Valid' : 'Reusable Templates'}
          value={isStudent ? stats.total - stats.revoked : templates.length}
          icon={isStudent ? FileCheck2 : LayoutTemplate}
          tone="indigo"
        />
      </div>

      <Card className="overflow-hidden border-slate-200/80 shadow-xs">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as typeof activeTab)}
        >
          <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-3">
            <TabsList>
              {canManage && (
                <TabsTrigger value="generate" className="gap-1.5 text-xs">
                  <Sparkles className="h-3.5 w-3.5" />
                  Bulk Generate &amp; Issue
                </TabsTrigger>
              )}
              <TabsTrigger value="issued" className="gap-1.5 text-xs">
                <Award className="h-3.5 w-3.5" />
                {isStudent ? 'My Certificates' : `Issued Registry (${certificates.length})`}
              </TabsTrigger>
              {canManage && (
                <TabsTrigger value="templates" className="gap-1.5 text-xs">
                  <LayoutTemplate className="h-3.5 w-3.5" />
                  Templates &amp; Visual Editor ({templates.length})
                </TabsTrigger>
              )}
            </TabsList>
          </div>

          <div className="p-5">
            {/* TAB 1: BULK GENERATE */}
            {canManage && (
              <TabsContent value="generate" className="mt-0 space-y-6">
                {/* Step 1: Configuration */}
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-2 lg:grid-cols-4">
                  {!fixedEventId && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Select Event</Label>
                      <select
                        value={selectedEventId}
                        onChange={(e) => setSelectedEventId(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                      >
                        <option value="">Standalone / External Event</option>
                        {events.map((ev) => (
                          <option key={ev.id} value={ev.id}>
                            {ev.eventCode} · {ev.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {!selectedEventId && !fixedEventId && (
                    <>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Program / Event Name</Label>
                        <Input
                          value={customEventName}
                          onChange={(e) => setCustomEventName(e.target.value)}
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Event Date</Label>
                        <Input
                          type="date"
                          value={customEventDate}
                          onChange={(e) => setCustomEventDate(e.target.value)}
                          className="h-9 text-xs"
                        />
                      </div>
                    </>
                  )}

                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Certificate Template</Label>
                    <select
                      value={selectedTemplateId}
                      onChange={(e) => setSelectedTemplateId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                    >
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Default Category</Label>
                    <select
                      value={selectedCategory}
                      onChange={(e) =>
                        setSelectedCategory(e.target.value as CertificateCategory)
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                    >
                      {CERTIFICATE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedCategory === 'Custom Certificate' && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Custom Category Title</Label>
                      <Input
                        value={customCategoryLabel}
                        onChange={(e) => setCustomCategoryLabel(e.target.value)}
                        placeholder="e.g. Best Innovation Award"
                        className="h-9 text-xs"
                      />
                    </div>
                  )}
                </div>

                {/* Step 2: Data Source Option A vs Option B */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Participant Data Source
                      </h3>
                      <p className="text-xs text-slate-500">
                        Pull eligible BuildX attendees automatically or upload any custom Excel/CSV spreadsheet.
                      </p>
                    </div>
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
                      <button
                        type="button"
                        onClick={() => setDataSource('event_registrations')}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          dataSource === 'event_registrations'
                            ? 'bg-[var(--bx-accent)] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Users className="h-3.5 w-3.5" />
                        Option A: Fetch Event Participants
                      </button>
                      <button
                        type="button"
                        onClick={() => setDataSource('spreadsheet_import')}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          dataSource === 'spreadsheet_import'
                            ? 'bg-[var(--bx-accent)] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        Option B: Excel / CSV Import
                      </button>
                    </div>
                  </div>

                  {dataSource === 'event_registrations' ? (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                      {!fixedEventId && !selectedEventId ? (
                        <p className="text-xs text-slate-500">
                          Select an event above to fetch registered &amp; attendance-verified participants, or switch to Excel/CSV Import.
                        </p>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="text-xs text-slate-600">
                              Eligibility Rule:{' '}
                              <span className="font-semibold text-slate-900">
                                {activeEvent?.certificateEligibilityRule === 'present_only'
                                  ? 'Confirmed & Marked Present Only'
                                  : 'Confirmed Registrations & Present'}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                value={deptFilter}
                                onChange={(e) => setDeptFilter(e.target.value)}
                                className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
                              >
                                <option value="ALL">All Departments</option>
                                {state.departments.map((d) => (
                                  <option key={d.id} value={d.code}>
                                    {d.code}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={catFilter}
                                onChange={(e) => setCatFilter(e.target.value)}
                                className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
                              >
                                <option value="ALL">All Categories</option>
                                {CERTIFICATE_CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={onlyMissing}
                                  onChange={(e) => setOnlyMissing(e.target.checked)}
                                />
                                Unissued only
                              </label>
                            </div>
                          </div>

                          <div className="max-h-60 overflow-auto rounded-lg border border-slate-200">
                            <Table className="text-xs">
                              <TableHeader>
                                <TableRow className="bg-slate-50">
                                  <TableHead className="w-10 px-3">
                                    <input
                                      type="checkbox"
                                      checked={
                                        participants.length > 0 &&
                                        selectedRegIds.length === participants.length
                                      }
                                      onChange={(e) =>
                                        setSelectedRegIds(
                                          e.target.checked
                                            ? participants.map((p) => p.id)
                                            : [],
                                        )
                                      }
                                    />
                                  </TableHead>
                                  <TableHead className="px-3">Participant</TableHead>
                                  <TableHead className="px-3">Roll &amp; Dept</TableHead>
                                  <TableHead className="px-3">Attendance</TableHead>
                                  <TableHead className="px-3">Existing Cert</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {loadingParticipants ? (
                                  <TableRow>
                                    <TableCell colSpan={5} className="py-6 text-center text-slate-500">
                                      Loading eligible participants…
                                    </TableCell>
                                  </TableRow>
                                ) : participants.length === 0 ? (
                                  <TableRow>
                                    <TableCell colSpan={5} className="py-6 text-center text-slate-500">
                                      No eligible participants found. Mark attendance as Present first or adjust filters.
                                    </TableCell>
                                  </TableRow>
                                ) : (
                                  participants.map((p) => (
                                    <TableRow key={p.id}>
                                      <TableCell className="px-3">
                                        <input
                                          type="checkbox"
                                          checked={selectedRegIds.includes(p.id)}
                                          onChange={(e) =>
                                            setSelectedRegIds((prev) =>
                                              e.target.checked
                                                ? [...prev, p.id]
                                                : prev.filter((id) => id !== p.id),
                                            )
                                          }
                                        />
                                      </TableCell>
                                      <TableCell className="px-3">
                                        <p className="font-medium text-slate-900">{p.studentName}</p>
                                        <p className="font-mono text-[11px] text-slate-500">{p.studentEmail}</p>
                                      </TableCell>
                                      <TableCell className="px-3">
                                        {p.studentRollNumber} · {p.departmentCode}
                                      </TableCell>
                                      <TableCell className="px-3">
                                        <StatusTag status={p.attendanceStatus} />
                                      </TableCell>
                                      <TableCell className="px-3 font-mono text-[11px] text-slate-600">
                                        {p.alreadyIssuedCode ? (
                                          <span className="text-emerald-700 font-semibold">
                                            {p.alreadyIssuedCode}
                                          </span>
                                        ) : (
                                          <span className="text-slate-400">Not issued</span>
                                        )}
                                      </TableCell>
                                    </TableRow>
                                  ))
                                )}
                              </TableBody>
                            </Table>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <DataImportMapper
                      scope="certificates"
                      requiredFields={['email', 'name']}
                      checkDuplicateRollNumbers={false}
                      confirmButtonLabel="Confirm Spreadsheet Certificate Rows"
                      onConfirm={(payload) => {
                        setImportedPayload(payload);
                        showToast(
                          `Loaded ${payload.records.length} validated participant row(s) from ${payload.fileName}.`,
                          'success',
                        );
                      }}
                    />
                  )}
                </div>

                {/* Step 3: Sample Preview & Duplicate Protection & Issue Actions */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                        <Eye className="h-3.5 w-3.5 text-[var(--bx-accent)]" />
                        Live Sample Certificate Render Preview
                      </h4>
                      <span className="text-[11px] text-slate-500">
                        Template: {activeTemplate?.name ?? 'None'}
                      </span>
                    </div>

                    {activeTemplate && samplePreviewParticipant ? (
                      <div
                        className="relative mx-auto aspect-[842/595] w-full overflow-hidden rounded-lg border border-slate-300 bg-[#fbfdff] shadow-xs"
                        style={{
                          backgroundImage:
                            activeTemplate.backgroundPreviewUrl &&
                            !activeTemplate.backgroundMimeType?.includes('pdf')
                              ? `url(${activeTemplate.backgroundPreviewUrl})`
                              : undefined,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }}
                      >
                        {(!activeTemplate.backgroundPreviewUrl ||
                          activeTemplate.backgroundMimeType?.includes('pdf')) && (
                          <>
                            <div className="pointer-events-none absolute inset-2 rounded border-2 border-[#1a73e8]" />
                            <div className="pointer-events-none absolute top-3.5 right-3.5 left-3.5 h-2 bg-[#1a73e8]" />
                          </>
                        )}
                        {activeTemplate.elements.map((el) => (
                          <div
                            key={el.id}
                            className="absolute flex items-center justify-center px-1 leading-tight"
                            style={{
                              left: `${el.xPercent}%`,
                              top: `${el.yPercent}%`,
                              width: `${el.widthPercent}%`,
                              height: `${el.heightPercent}%`,
                              fontSize: `${Math.max(7, el.fontSize * 0.55)}px`,
                              fontWeight: el.fontWeight,
                              color: el.color,
                              textAlign: el.align,
                            }}
                          >
                            {el.type === 'qr'
                              ? '[QR]'
                              : renderPersonalizedTemplate(el.content, samplePreviewParticipant)}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                        Select participants or confirm an Excel/CSV sheet to preview populated placeholders.
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 space-y-4">
                    <div className="space-y-3 text-xs">
                      <h4 className="text-sm font-semibold text-slate-900">
                        Generation &amp; Distribution Summary
                      </h4>
                      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Selected Source:</span>
                          <span className="font-semibold text-slate-900">
                            {dataSource === 'event_registrations'
                              ? `Event Participants (${selectedRegIds.length})`
                              : `Spreadsheet (${importedPayload?.records.length ?? 0} rows)`}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Category:</span>
                          <span className="font-medium text-slate-900">{selectedCategory}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Template:</span>
                          <span className="font-medium text-slate-900">
                            {activeTemplate?.name ?? '—'}
                          </span>
                        </div>
                      </div>

                      <label className="flex items-start gap-2 rounded-lg border border-slate-200 p-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={regenerateExisting}
                          onChange={(e) => setRegenerateExisting(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span>
                          <strong className="block text-slate-900">
                            Allow regeneration of existing certificates
                          </strong>
                          <span className="text-[11px] text-slate-500">
                            By default, BuildX skips recipients who already hold a valid certificate for this event &amp; category.
                          </span>
                        </span>
                      </label>
                    </div>

                    <div className="space-y-2 pt-2">
                      <Button
                        type="button"
                        disabled={generating}
                        onClick={() => void handleGenerateBulk(false)}
                        variant="outline"
                        className="w-full gap-1.5 text-xs"
                      >
                        <Award className="h-3.5 w-3.5" />
                        {generating ? 'Generating…' : 'Generate PDF Certificates Only'}
                      </Button>
                      <Button
                        type="button"
                        disabled={generating}
                        onClick={() => void handleGenerateBulk(true)}
                        className="w-full gap-1.5 text-xs"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {generating
                          ? 'Generating & Sending…'
                          : 'Generate & Email Certificates Now'}
                      </Button>
                    </div>
                  </div>
                </div>
              </TabsContent>
            )}

            {/* TAB 2: ISSUED CERTIFICATES REGISTRY & DOWNLOAD / EMAIL TRACKING */}
            <TabsContent value="issued" className="mt-0 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                  <div className="relative flex-1 max-w-xs">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search certificate ID, student, roll no…"
                      className="h-9 pl-8 text-xs"
                    />
                  </div>
                  <select
                    value={validityFilter}
                    onChange={(e) =>
                      setValidityFilter(e.target.value as typeof validityFilter)
                    }
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="ALL">All Validity</option>
                    <option value="Valid">Valid Only</option>
                    <option value="Revoked">Revoked Only</option>
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="ALL">All Delivery Statuses</option>
                    <option value="Generated">Generated</option>
                    <option value="Queued">Queued</option>
                    <option value="Sent">Sent</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Failed">Failed</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={workingBatchAction || filteredCertificates.length === 0}
                    onClick={() => void handleBulkZipDownload()}
                    className="h-9 gap-1.5 text-xs bg-white"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Download ZIP ({selectedCertIds.length || filteredCertificates.length})
                  </Button>
                  {canManage && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={workingBatchAction || filteredCertificates.length === 0}
                      onClick={() => void handleBulkSendEmail()}
                      className="h-9 gap-1.5 text-xs"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send / Resend ({selectedCertIds.length || filteredCertificates.length})
                    </Button>
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <Table className="text-xs">
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead className="w-10 px-3">
                        <input
                          type="checkbox"
                          checked={
                            filteredCertificates.length > 0 &&
                            selectedCertIds.length === filteredCertificates.length
                          }
                          onChange={(e) =>
                            setSelectedCertIds(
                              e.target.checked ? filteredCertificates.map((c) => c.id) : [],
                            )
                          }
                        />
                      </TableHead>
                      <TableHead className="px-3">Certificate ID</TableHead>
                      <TableHead className="px-3">Recipient</TableHead>
                      <TableHead className="px-3">Event &amp; Category</TableHead>
                      <TableHead className="px-3">Validity</TableHead>
                      <TableHead className="px-3">Distribution</TableHead>
                      <TableHead className="px-3 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="py-8 text-center text-slate-500">
                          Loading certificates…
                        </TableCell>
                      </TableRow>
                    ) : filteredCertificates.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="py-8 text-center text-slate-500">
                          No certificates found matching the current filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredCertificates.map((cert) => (
                        <TableRow key={cert.id}>
                          <TableCell className="px-3">
                            <input
                              type="checkbox"
                              checked={selectedCertIds.includes(cert.id)}
                              onChange={(e) =>
                                setSelectedCertIds((prev) =>
                                  e.target.checked
                                    ? [...prev, cert.id]
                                    : prev.filter((id) => id !== cert.id),
                                )
                              }
                            />
                          </TableCell>
                          <TableCell className="px-3 font-mono font-semibold text-slate-900">
                            {cert.certificateCode}
                            <p className="font-sans text-[11px] font-normal text-slate-500">
                              Issued {cert.issueDate}
                            </p>
                          </TableCell>
                          <TableCell className="px-3">
                            <p className="font-medium text-slate-900">{cert.recipientName}</p>
                            <p className="text-[11px] text-slate-500">
                              {cert.rollNumber} · {cert.departmentCode} · {cert.recipientEmail}
                            </p>
                          </TableCell>
                          <TableCell className="px-3">
                            <p className="font-medium text-slate-900">{cert.eventName}</p>
                            <p className="text-[11px] text-slate-500">
                              {cert.customCategoryLabel || cert.category}
                            </p>
                          </TableCell>
                          <TableCell className="px-3">
                            <StatusTag status={cert.validityStatus} />
                          </TableCell>
                          <TableCell className="px-3">
                            <button
                              type="button"
                              onClick={() => void handleViewDeliveryLogs(cert)}
                              className="cursor-pointer hover:opacity-80"
                              title="View delivery logs"
                            >
                              <StatusTag status={cert.distributionStatus} />
                            </button>
                          </TableCell>
                          <TableCell className="px-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setPreviewCert(cert)}
                                title="Preview PDF"
                                className="h-7 px-2 text-xs text-slate-700"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                              <a
                                href={`/api/certificates/${encodeURIComponent(cert.id)}/pdf`}
                                className="inline-flex h-7 items-center rounded-md px-2 text-xs font-medium text-[#1a73e8] hover:bg-blue-50"
                                title="Download PDF"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </a>
                              <a
                                href={`/verify/${encodeURIComponent(cert.certificateCode)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex h-7 items-center rounded-md px-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                                title="Open public verification link"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                              {canManage && cert.validityStatus === 'Valid' && (
                                <>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => void handleBulkSendEmail([cert.id])}
                                    title="Send / Resend Email"
                                    className="h-7 px-2 text-xs text-emerald-700"
                                  >
                                    <RefreshCw className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setRevokeTarget(cert);
                                      setRevokeReason('');
                                    }}
                                    title="Revoke certificate"
                                    className="h-7 px-2 text-xs text-rose-600"
                                  >
                                    <ShieldAlert className="h-3.5 w-3.5" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            {/* TAB 3: TEMPLATES & VISUAL EDITOR */}
            {canManage && (
              <TabsContent value="templates" className="mt-0 space-y-5">
                {editingTemplate ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {editingTemplate === 'new'
                          ? 'Create Certificate Template'
                          : `Editing: ${editingTemplate.name}`}
                      </h3>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingTemplate(null)}
                        className="text-xs"
                      >
                        Back to Templates List
                      </Button>
                    </div>
                    <CertificateTemplateEditor
                      initialTemplate={editingTemplate === 'new' ? null : editingTemplate}
                      onSave={handleSaveTemplate}
                      onCancel={() => setEditingTemplate(null)}
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          Reusable Certificate Templates
                        </h3>
                        <p className="text-xs text-slate-500">
                          Create or customize visual templates with PNG/JPG/PDF backgrounds, dynamic placeholders, signatures, and QR verification blocks.
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setEditingTemplate('new')}
                        className="gap-1.5 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        New Certificate Template
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {templates.map((tpl) => (
                        <Card key={tpl.id} className="overflow-hidden border-slate-200 shadow-none">
                          <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3 flex items-start justify-between gap-2">
                            <div>
                              <CardTitle className="text-sm font-semibold text-slate-900">
                                {tpl.name}
                              </CardTitle>
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {tpl.elements.length} layout elements · Updated {tpl.updatedAt}
                              </p>
                            </div>
                          </div>
                          <CardContent className="p-4 space-y-3 text-xs">
                            <p className="text-slate-600 line-clamp-2">{tpl.description}</p>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <div className="flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setEditingTemplate(tpl)}
                                  className="h-8 text-xs"
                                >
                                  Open Visual Editor
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setSelectedTemplateId(tpl.id);
                                    setActiveTab('generate');
                                  }}
                                  className="h-8 text-xs text-[#1a73e8]"
                                >
                                  Use
                                </Button>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => void handleDeleteTemplate(tpl.id)}
                                className="h-8 px-2 text-rose-600 hover:bg-rose-50"
                                title="Delete template"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </>
                )}
              </TabsContent>
            )}
          </div>
        </Tabs>
      </Card>

      {/* Inline PDF Preview Modal */}
      <Dialog open={Boolean(previewCert)} onOpenChange={(o) => !o && setPreviewCert(null)}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              Certificate Preview · {previewCert?.certificateCode}
            </DialogTitle>
            <DialogDescription>
              Issued to {previewCert?.recipientName} ({previewCert?.rollNumber}) for{' '}
              {previewCert?.eventName}
            </DialogDescription>
          </DialogHeader>
          {previewCert && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 h-[62vh]">
              <iframe
                src={`/api/certificates/${encodeURIComponent(previewCert.id)}/pdf?inline=1`}
                title={previewCert.certificateCode}
                className="h-full w-full"
              />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPreviewCert(null)}>
              Close
            </Button>
            {previewCert && (
              <a
                href={`/api/certificates/${encodeURIComponent(previewCert.id)}/pdf`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--bx-accent)] px-4 text-xs font-medium text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </a>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delivery Logs Modal */}
      <Dialog open={Boolean(logsDialog)} onOpenChange={(o) => !o && setLogsDialog(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Delivery History · {logsDialog?.cert.certificateCode}
            </DialogTitle>
            <DialogDescription>
              Recipient: {logsDialog?.cert.recipientEmail} · Current Status:{' '}
              {logsDialog?.cert.distributionStatus}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead className="px-3">Timestamp</TableHead>
                  <TableHead className="px-3">Mode</TableHead>
                  <TableHead className="px-3">Status</TableHead>
                  <TableHead className="px-3">Message</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logsDialog?.logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-5 text-center text-slate-500">
                      Certificate PDF generated; no email dispatch attempts recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  logsDialog?.logs.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="px-3 font-mono text-[11px]">{l.lastAttemptAt}</TableCell>
                      <TableCell className="px-3">{l.deliveryMode}</TableCell>
                      <TableCell className="px-3">
                        <StatusTag status={l.status} />
                      </TableCell>
                      <TableCell className="px-3 text-slate-600">{l.message}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLogsDialog(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Certificate Dialog */}
      <Dialog open={Boolean(revokeTarget)} onOpenChange={(o) => !o && setRevokeTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-700">
              <AlertCircle className="h-4 w-4" />
              Revoke Certificate
            </DialogTitle>
            <DialogDescription>
              Public verification links for{' '}
              <strong>{revokeTarget?.certificateCode}</strong> will immediately show Revoked status.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="revoke-reason" className="text-xs font-medium">
              Mandatory Revocation Reason
            </Label>
            <Textarea
              id="revoke-reason"
              rows={3}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="e.g. Issued in error or eligibility criteria not met"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRevokeTarget(null)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={() => void handleRevokeConfirm()}>
              Confirm Revocation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
