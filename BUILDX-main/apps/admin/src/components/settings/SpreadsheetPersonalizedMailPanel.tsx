'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { DataImportMapper, type DataImportConfirmedPayload } from '@/components/import/DataImportMapper';
import { EmailAttachmentsBar } from '@/components/settings/EmailAttachmentsBar';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { Input, Label, Textarea } from '@/components/ui/input-primitives';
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
  buildRecordPlaceholderMap,
  findMissingPlaceholdersInRecords,
  renderPersonalizedTemplate,
} from '@/lib/spreadsheet-helpers';
import type {
  BulkMailColumnConfigField,
  BulkMailColumnTemplate,
  EmailAttachmentMeta,
  EmailDispatchBatch,
  EmailDispatchItem,
} from '@/types/buildx';

interface SpreadsheetPersonalizedMailPanelProps {
  senderName: string;
  senderEmail: string;
  smtpHost: string;
  initialSubject?: string;
  initialBody?: string;
}

export function SpreadsheetPersonalizedMailPanel({
  senderName,
  senderEmail,
  smtpHost,
  initialSubject = '',
  initialBody = '',
}: SpreadsheetPersonalizedMailPanelProps) {
  const { state, showToast, refreshState } = useBuildX();
  const [importedPayload, setImportedPayload] = useState<DataImportConfirmedPayload | null>(null);
  const [subject, setSubject] = useState(
    initialSubject || 'Hello {{name}}, Important BuildX Announcement',
  );
  const [body, setBody] = useState(
    initialBody ||
      'Dear {{name}},\n\nWe are pleased to share an important announcement from BuildX.\n\nYour department: {{department}}\n\nFor further information, please contact the BuildX team.\n\nRegards,\nBuildX Administration',
  );
  const [attachments, setAttachments] = useState<EmailAttachmentMeta[]>([]);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [activeFieldTarget, setActiveFieldTarget] = useState<'subject' | 'body'>('body');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [ignoreWarnings, setIgnoreWarnings] = useState(false);
  const [sending, setSending] = useState(false);

  const [batches, setBatches] = useState<EmailDispatchBatch[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [inspectedBatch, setInspectedBatch] = useState<{
    batch: EmailDispatchBatch;
    items: EmailDispatchItem[];
  } | null>(null);
  const [retryingBatchId, setRetryingBatchId] = useState<string | null>(null);

  // Configurable Upload Schema Designer (Step 0 before Upload)
  const [columnTemplates, setColumnTemplates] = useState<BulkMailColumnTemplate[]>([]);
  const [selectedColTplId, setSelectedColTplId] = useState<string>('');
  const [schemaOpen, setSchemaOpen] = useState(true);
  const [schemaName, setSchemaName] = useState('Custom Bulk Mail Format');
  const [schemaColumns, setSchemaColumns] = useState<BulkMailColumnConfigField[]>([
    { key: 'name', label: 'Participant Name', required: true, order: 0 },
    { key: 'email', label: 'Email Address', required: true, order: 1 },
    { key: 'roll_number', label: 'Roll Number', required: false, order: 2 },
    { key: 'organization', label: 'Organization Name', required: false, isCustom: true, order: 3 },
    { key: 'domain', label: 'Domain', required: false, isCustom: true, order: 4 },
    { key: 'event_name', label: 'Event Name', required: false, isCustom: true, order: 5 },
  ]);
  const [newColLabel, setNewColLabel] = useState('');
  const [savingSchema, setSavingSchema] = useState(false);

  const loadColumnTemplates = useCallback(async () => {
    try {
      const res = await fetch('/api/imports/column-templates', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { templates?: BulkMailColumnTemplate[] };
      if (data.templates && data.templates.length > 0) {
        setColumnTemplates(data.templates);
      }
    } catch {
      // ignore non-fatal fetch error
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/imports/column-templates', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { templates?: BulkMailColumnTemplate[] } | null) => {
        if (active && data?.templates && data.templates.length > 0) {
          setColumnTemplates(data.templates);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const activeColumnTemplate = useMemo<BulkMailColumnTemplate>(
    () => ({
      id: selectedColTplId || 'custom-schema',
      name: schemaName,
      columns: schemaColumns,
      createdByName: 'Super Admin',
      createdAt: '',
      updatedAt: '',
    }),
    [selectedColTplId, schemaName, schemaColumns],
  );

  const handleSelectColumnPreset = (presetId: string) => {
    setSelectedColTplId(presetId);
    const tpl = columnTemplates.find((t) => t.id === presetId);
    if (tpl) {
      setSchemaName(tpl.name);
      setSchemaColumns([...tpl.columns].sort((a, b) => a.order - b.order));
      showToast(`Loaded upload template "${tpl.name}".`);
    }
  };

  const handleMoveSchemaCol = (idx: number, dir: -1 | 1) => {
    setSchemaColumns((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return next.map((c, i) => ({ ...c, order: i }));
    });
  };

  const handleAddSchemaCol = () => {
    const clean = newColLabel.trim();
    if (!clean) return;
    const key = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    if (!key || schemaColumns.some((c) => c.key === key)) {
      showToast('Column with this field key already exists.', 'error');
      return;
    }
    setSchemaColumns((prev) => [
      ...prev,
      { key, label: clean, required: false, isCustom: true, order: prev.length },
    ]);
    setNewColLabel('');
  };

  const handleSaveColumnPreset = async () => {
    if (!schemaName.trim()) {
      showToast('Enter a template name before saving.', 'error');
      return;
    }
    setSavingSchema(true);
    try {
      const res = await fetch('/api/imports/column-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedColTplId || undefined,
          name: schemaName.trim(),
          columns: schemaColumns,
        }),
      });
      const data = (await res.json()) as { template?: BulkMailColumnTemplate; error?: string };
      if (!res.ok || !data.template) {
        showToast(data.error ?? 'Failed to save column template.', 'error');
        return;
      }
      setSelectedColTplId(data.template.id);
      await loadColumnTemplates();
      showToast(`Saved column configuration "${data.template.name}".`, 'success');
    } finally {
      setSavingSchema(false);
    }
  };

  const handleDownloadConfiguredTemplate = async (format: 'csv' | 'xlsx') => {
    try {
      const res = await fetch('/api/imports/column-templates/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          templateName: schemaName.trim() || 'bulk-mail-template',
          columns: schemaColumns,
        }),
      });
      if (!res.ok) {
        showToast('Failed to generate template file.', 'error');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(schemaName || 'bulk-mail-template').toLowerCase().replace(/[^a-z0-9-]+/g, '-')}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${format.toUpperCase()} template cleanly.`);
    } catch {
      showToast('Download error.', 'error');
    }
  };

  const fetchBatches = useCallback(async () => {
    setLoadingBatches(true);
    try {
      const res = await fetch('/api/email/batches', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { batches?: EmailDispatchBatch[] };
        setBatches(data.batches ?? []);
      }
    } finally {
      setLoadingBatches(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/email/batches', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { batches?: EmailDispatchBatch[] } | null) => {
        if (active && data?.batches) setBatches(data.batches);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const availablePlaceholders = useMemo(() => {
    const standard = [
      { key: 'name', label: 'Name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'roll_number', label: 'Roll Number' },
      { key: 'department', label: 'Department' },
    ];
    const custom = (importedPayload?.customFields ?? []).map((cf) => ({
      key: cf.key,
      label: cf.label,
    }));
    const mappedCustomKeys = new Set(standard.map((s) => s.key));
    const extras: Array<{ key: string; label: string }> = [];
    for (const c of custom) {
      if (!mappedCustomKeys.has(c.key)) {
        mappedCustomKeys.add(c.key);
        extras.push(c);
      }
    }
    return [...standard, ...extras];
  }, [importedPayload]);

  const records = useMemo(() => importedPayload?.records ?? [], [importedPayload]);
  const sampleRecord = records[previewIdx] ?? records[0];

  const sampleRendered = useMemo(() => {
    if (!sampleRecord) {
      return {
        subject,
        body,
      };
    }
    const map = buildRecordPlaceholderMap(sampleRecord);
    return {
      subject: renderPersonalizedTemplate(subject, map),
      body: renderPersonalizedTemplate(body, map),
    };
  }, [sampleRecord, subject, body]);

  const missingPlaceholders = useMemo(() => {
    if (records.length === 0) return [];
    return findMissingPlaceholdersInRecords([subject, body], records);
  }, [records, subject, body]);

  const insertPlaceholder = (key: string) => {
    const token = `{{${key}}}`;
    if (activeFieldTarget === 'subject') {
      setSubject((prev) => `${prev}${prev.endsWith(' ') || prev === '' ? '' : ' '}${token}`);
    } else {
      setBody((prev) => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') || prev === '' ? '' : ' '}${token}`);
    }
  };

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (records.length === 0) {
      showToast('Confirm an Excel/CSV recipient list before dispatching.', 'error');
      return;
    }
    if (!subject.trim() || !body.trim()) {
      showToast('Subject and email body are required.', 'error');
      return;
    }
    setIgnoreWarnings(missingPlaceholders.length === 0);
    setConfirmOpen(true);
  };

  const handleConfirmSend = async () => {
    if (!importedPayload) return;
    setSending(true);
    try {
      const res = await fetch('/api/email/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectTemplate: subject,
          bodyTemplate: body,
          audienceSummary: `${importedPayload.fileName} (${importedPayload.worksheetName}) · ${records.length} recipients`,
          records,
          attachments,
          ignoreUnmappedWarnings: ignoreWarnings || missingPlaceholders.length === 0,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        deliveryNote?: string;
        batch?: EmailDispatchBatch;
      };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to dispatch batch.', 'error');
        return;
      }
      showToast(data.deliveryNote ?? 'Batch personalized emails processed.', 'success');
      setConfirmOpen(false);
      await fetchBatches();
      await refreshState();
    } finally {
      setSending(false);
    }
  };

  const handleInspectBatch = async (batchId: string) => {
    const res = await fetch(`/api/email/batches?id=${encodeURIComponent(batchId)}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as {
        batch: EmailDispatchBatch;
        items: EmailDispatchItem[];
      };
      setInspectedBatch(data);
    } else {
      showToast('Failed to load batch item details.', 'error');
    }
  };

  const handleRetryBatch = async (batchId: string, includeQueued = false) => {
    setRetryingBatchId(batchId);
    try {
      const res = await fetch(`/api/email/batches/${encodeURIComponent(batchId)}/retry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ includeQueued }),
      });
      const data = (await res.json()) as { error?: string; deliveryNote?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to retry batch items.', 'error');
        return;
      }
      showToast(data.deliveryNote ?? 'Batch retry completed.', 'success');
      await fetchBatches();
      if (inspectedBatch?.batch.id === batchId) {
        await handleInspectBatch(batchId);
      }
      await refreshState();
    } finally {
      setRetryingBatchId(null);
    }
  };

  return (
    <div className="space-y-5">
      {!importedPayload ? (
        <div className="space-y-4">
          <Card className="shadow-none">
            <CardHeader className="border-b border-slate-100 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Settings2 className="h-4 w-4 text-[#165ec6]" />
                    Step 0: Configure Upload Structure &amp; Download Template
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Define expected columns, order, and required flags before uploading. Uploaded CSV/XLSX files match headers intelligently regardless of column sequence.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSchemaOpen((v) => !v)}
                  className="text-xs"
                >
                  {schemaOpen ? 'Hide Designer' : 'Configure Columns'}
                </Button>
              </div>
            </CardHeader>
            {schemaOpen && (
              <CardContent className="pt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div>
                    <Label className="text-xs font-medium">Saved Structure Preset</Label>
                    <select
                      value={selectedColTplId}
                      onChange={(e) => handleSelectColumnPreset(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                    >
                      <option value="">-- Custom Working Schema --</option>
                      {columnTemplates.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.name} ({tpl.columns.length} cols)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Configuration Name</Label>
                    <Input
                      value={schemaName}
                      onChange={(e) => setSchemaName(e.target.value)}
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={savingSchema}
                      onClick={() => void handleSaveColumnPreset()}
                      className="h-9 gap-1.5 text-xs"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Preset
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleDownloadConfiguredTemplate('csv')}
                      className="h-9 gap-1 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" /> CSV
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleDownloadConfiguredTemplate('xlsx')}
                      className="h-9 gap-1 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" /> XLSX
                    </Button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-20 text-xs">Order</TableHead>
                        <TableHead className="text-xs">Field Key (Placeholder)</TableHead>
                        <TableHead className="text-xs">Configured Column Header</TableHead>
                        <TableHead className="w-28 text-xs">Required</TableHead>
                        <TableHead className="w-20 text-right text-xs">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {schemaColumns.map((col, idx) => (
                        <TableRow key={col.key}>
                          <TableCell className="py-1.5">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveSchemaCol(idx, -1)}
                                className="rounded border border-slate-200 p-1 text-slate-600 disabled:opacity-40"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === schemaColumns.length - 1}
                                onClick={() => handleMoveSchemaCol(idx, 1)}
                                className="rounded border border-slate-200 p-1 text-slate-600 disabled:opacity-40"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                          </TableCell>
                          <TableCell className="py-1.5 font-mono text-[11px] text-blue-700">
                            {`{{${col.key}}}`}
                          </TableCell>
                          <TableCell className="py-1.5">
                            <Input
                              value={col.label}
                              onChange={(e) =>
                                setSchemaColumns((prev) =>
                                  prev.map((c, i) => (i === idx ? { ...c, label: e.target.value } : c)),
                                )
                              }
                              className="h-8 text-xs"
                            />
                          </TableCell>
                          <TableCell className="py-1.5">
                            <label className="inline-flex items-center gap-1.5 text-xs">
                              <input
                                type="checkbox"
                                checked={col.required}
                                disabled={col.key === 'email'}
                                onChange={(e) =>
                                  setSchemaColumns((prev) =>
                                    prev.map((c, i) =>
                                      i === idx ? { ...c, required: e.target.checked } : c,
                                    ),
                                  )
                                }
                              />
                              <span>{col.required ? 'Required' : 'Optional'}</span>
                            </label>
                          </TableCell>
                          <TableCell className="py-1.5 text-right">
                            <button
                              type="button"
                              disabled={col.key === 'email' || col.key === 'name'}
                              onClick={() =>
                                setSchemaColumns((prev) =>
                                  prev.filter((_, i) => i !== idx).map((c, j) => ({ ...c, order: j })),
                                )
                              }
                              className="rounded p-1 text-rose-500 hover:bg-rose-50 disabled:opacity-30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={newColLabel}
                    onChange={(e) => setNewColLabel(e.target.value)}
                    placeholder="Add custom field column (e.g. Track, Committee, T-Shirt Size)"
                    className="h-8 max-w-xs text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAddSchemaCol}
                    className="h-8 gap-1 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Column
                  </Button>
                </div>
              </CardContent>
            )}
          </Card>

          <DataImportMapper
            scope="bulk_email"
            requiredFields={['email', 'name']}
            checkDuplicateRollNumbers={false}
            activeColumnTemplate={activeColumnTemplate}
            confirmButtonLabel="Confirm & Proceed to Personalized Email"
            onConfirm={(payload) => {
              setImportedPayload(payload);
              setPreviewIdx(0);
              showToast(
                `Confirmed ${payload.records.length} validated recipient(s) from ${payload.fileName}.`,
                'success',
              );
            }}
          />
        </div>
      ) : (
        <Card className="shadow-none">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <Sparkles className="h-4 w-4 text-[var(--bx-accent)]" />
                  Personalized Bulk Email Composer
                </CardTitle>
                <CardDescription className="text-xs">
                  Dataset confirmed from <strong>{importedPayload.fileName}</strong> (
                  {importedPayload.worksheetName}) ·{' '}
                  <span className="font-semibold text-emerald-700">
                    {records.length} validated unique recipient(s)
                  </span>
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setImportedPayload(null)}
                className="gap-1.5 bg-white text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Change Spreadsheet / Remap Columns
              </Button>
            </div>
          </CardHeader>

          <form onSubmit={handleOpenConfirm}>
            <CardContent className="space-y-5 pt-5">
              {/* Recipient quick summary strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 text-[var(--bx-accent)]" />
                  <span>
                    <strong>{records.length}</strong> recipient(s) ready ·{' '}
                    <span className="text-slate-500">
                      Mapped fields: {importedPayload.mappings.map((m) => m.destinationLabel).join(', ')}
                    </span>
                  </span>
                </div>
                <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 border border-slate-200">
                  Chunked batch dispatch · {smtpHost}
                </span>
              </div>

              {/* Placeholder insert toolbar */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-xs font-medium text-slate-700">
                    Insert Personalized Placeholders (click to insert into{' '}
                    <button
                      type="button"
                      onClick={() =>
                        setActiveFieldTarget((t) => (t === 'subject' ? 'body' : 'subject'))
                      }
                      className="font-semibold text-[var(--bx-accent)] underline cursor-pointer"
                    >
                      {activeFieldTarget === 'subject' ? 'Subject' : 'Message Body'}
                    </button>
                    )
                  </Label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availablePlaceholders.map((ph) => (
                    <button
                      key={ph.key}
                      type="button"
                      onClick={() => insertPlaceholder(ph.key)}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--bx-accent-border)] bg-[var(--bx-accent-soft)] px-2.5 py-1 text-[11px] font-mono font-medium text-[var(--bx-accent-soft-text)] hover:bg-blue-100 cursor-pointer"
                    >
                      {`{{${ph.key}}}`}
                      <span className="font-sans text-[10px] text-slate-500">({ph.label})</span>
                    </button>
                  ))}
                </div>
              </div>

              {missingPlaceholders.length > 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div>
                    <p className="font-semibold">Unmapped or empty placeholder warning</p>
                    <p className="mt-0.5">
                      The placeholder(s){' '}
                      <span className="font-mono font-semibold">
                        {missingPlaceholders.map((m) => `{{${m}}}`).join(', ')}
                      </span>{' '}
                      do not have values across all mapped recipients. Unresolved placeholders render blank unless mapped.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Left: Composer */}
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="sp-subject" className="text-xs">
                      Subject Template
                    </Label>
                    <Input
                      id="sp-subject"
                      value={subject}
                      onFocus={() => setActiveFieldTarget('subject')}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Hello {{name}}, Important BuildX Announcement"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sp-body" className="text-xs">
                      Body Template
                    </Label>
                    <Textarea
                      id="sp-body"
                      rows={9}
                      value={body}
                      onFocus={() => setActiveFieldTarget('body')}
                      onChange={(e) => setBody(e.target.value)}
                    />
                  </div>
                  <EmailAttachmentsBar
                    attachments={attachments}
                    onChange={setAttachments}
                    inputId="spreadsheet-mail-attachments"
                  />
                </div>

                {/* Right: Live Personalized Sample Preview */}
                <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <Eye className="h-3.5 w-3.5 text-[var(--bx-accent)]" />
                      Live Personalized Preview
                    </div>
                    <select
                      aria-label="Preview recipient"
                      value={previewIdx}
                      onChange={(e) => setPreviewIdx(Number(e.target.value))}
                      className="h-8 max-w-[230px] rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-800"
                    >
                      {records.slice(0, 25).map((r, i) => (
                        <option key={`${r.email}-${i}`} value={i}>
                          Row {r.rowNumber}: {r.name} ({r.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  {sampleRecord && (
                    <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2.5 text-xs flex-1">
                      <div className="border-b border-slate-100 pb-2 space-y-1">
                        <div>
                          <span className="text-slate-400">To: </span>
                          <span className="font-medium text-slate-900">{sampleRecord.name}</span>{' '}
                          <span className="font-mono text-slate-500">&lt;{sampleRecord.email}&gt;</span>
                        </div>
                        <div>
                          <span className="text-slate-400">Subject: </span>
                          <span className="font-semibold text-slate-900">{sampleRendered.subject}</span>
                        </div>
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">
                        {sampleRendered.body}
                        {`\n\n--\n${senderName} (${state.settings.general.platformName})\nContact: ${senderEmail}`}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">
                From <strong>{senderName}</strong> &lt;{senderEmail}&gt; · Chunked background batch
              </p>
              <Button type="submit" disabled={sending} className="gap-1.5 text-xs">
                <Send className="h-3.5 w-3.5" />
                {sending ? 'Dispatching…' : `Review & Send to ${records.length} Recipients`}
              </Button>
            </CardFooter>
          </form>
        </Card>
      )}

      {/* Batch Delivery Log & Retry Table */}
      <Card className="overflow-hidden py-0 shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FileSpreadsheet className="h-4 w-4 text-[var(--bx-accent)]" />
              Personalized Spreadsheet Dispatch Batches
            </h2>
            <p className="text-xs text-slate-500">
              Track individual batch progress, delivery mode, failures, and retries.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void fetchBatches()}
            disabled={loadingBatches}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingBatches ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
        <Table className="text-xs">
          <TableHeader>
            <TableRow className="bg-slate-50/70 text-xs font-semibold text-slate-600 hover:bg-slate-50/70">
              <TableHead className="px-4">Subject Template</TableHead>
              <TableHead className="px-4">Source</TableHead>
              <TableHead className="px-4">Total</TableHead>
              <TableHead className="px-4">Sent / Queued / Failed</TableHead>
              <TableHead className="px-4">Status</TableHead>
              <TableHead className="px-4 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {batches.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-6 text-center text-xs text-slate-500">
                  No personalized spreadsheet dispatch batches recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              batches.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="px-4 py-3 font-medium text-slate-900">
                    {b.subjectTemplate}
                    <p className="text-[11px] font-normal text-slate-500">{b.createdAt}</p>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-slate-600">{b.audienceSummary}</TableCell>
                  <TableCell className="px-4 py-3 font-semibold tabular-nums">
                    {b.totalRecipients}
                  </TableCell>
                  <TableCell className="px-4 py-3 tabular-nums">
                    <span className="text-emerald-700 font-medium">{b.sentCount} sent</span>
                    {' · '}
                    <span className="text-amber-700 font-medium">{b.queuedCount} queued</span>
                    {' · '}
                    <span className="text-rose-700 font-medium">{b.failedCount} failed</span>
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                        b.status === 'Completed'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : b.status === 'Failed'
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {b.status} ({b.deliveryMode === 'smtp' ? 'SMTP' : 'Queued'})
                    </span>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right space-x-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleInspectBatch(b.id)}
                      className="text-xs text-[var(--bx-accent-soft-text)]"
                    >
                      Inspect
                    </Button>
                    {(b.failedCount > 0 || b.queuedCount > 0) && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={retryingBatchId === b.id}
                        onClick={() => void handleRetryBatch(b.id, b.failedCount === 0)}
                        className="text-xs bg-white"
                      >
                        <RotateCcw className="mr-1 h-3 w-3" />
                        Retry
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Confirm Bulk Dispatch Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Confirm Personalized Bulk Email Dispatch</DialogTitle>
            <DialogDescription>
              Ready to send personalized emails to {records.length} validated unique recipient(s).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Total unique recipients:</span>
                <strong className="text-slate-900">{records.length}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Sample Subject:</span>
                <strong className="text-slate-900">{sampleRendered.subject}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Attachments:</span>
                <span className="text-slate-900">{attachments.length} file(s)</span>
              </div>
            </div>

            {missingPlaceholders.length > 0 && (
              <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ignoreWarnings}
                  onChange={(e) => setIgnoreWarnings(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I acknowledge that {missingPlaceholders.map((m) => `{{${m}}}`).join(', ')} are empty for some rows and want to send anyway.
                </span>
              </label>
            )}

            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase text-slate-400">
                Sample Output ({sampleRecord?.email})
              </p>
              <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap font-sans text-xs text-slate-700">
                {sampleRendered.body}
              </pre>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={sending || (missingPlaceholders.length > 0 && !ignoreWarnings)}
              onClick={() => void handleConfirmSend()}
              className="gap-1.5"
            >
              <Mail className="h-3.5 w-3.5" />
              {sending ? 'Sending batch…' : `Confirm & Send (${records.length})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Inspect Batch Items Dialog */}
      <Dialog
        open={Boolean(inspectedBatch)}
        onOpenChange={(open) => !open && setInspectedBatch(null)}
      >
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{inspectedBatch?.batch.subjectTemplate}</DialogTitle>
            <DialogDescription>
              {inspectedBatch?.batch.audienceSummary} · Created {inspectedBatch?.batch.createdAt}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] overflow-auto rounded-xl border border-slate-200">
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead className="px-3">Recipient</TableHead>
                  <TableHead className="px-3">Rendered Subject</TableHead>
                  <TableHead className="px-3">Status</TableHead>
                  <TableHead className="px-3">Retries / Error</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inspectedBatch?.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="px-3 py-2">
                      <p className="font-medium text-slate-900">{item.recipientName}</p>
                      <p className="font-mono text-[11px] text-slate-500">{item.recipientEmail}</p>
                    </TableCell>
                    <TableCell className="px-3 py-2 text-slate-700">{item.renderedSubject}</TableCell>
                    <TableCell className="px-3 py-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium ${
                          item.status === 'Sent'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.status === 'Failed'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {item.status}
                      </span>
                    </TableCell>
                    <TableCell className="px-3 py-2 text-slate-500">
                      Retries: {item.retryCount}
                      {item.errorMessage ? ` · ${item.errorMessage}` : ''}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setInspectedBatch(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
