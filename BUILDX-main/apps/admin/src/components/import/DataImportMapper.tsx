'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Bookmark,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input-primitives';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useBuildX } from '@/context/BuildXContext';
import {
  buildAutoMappingsFromColumns,
  DEFAULT_IMPORT_DESTINATION_FIELDS,
  inspectWorksheetColumns,
  sanitizeFieldKey,
  validateAndMapSpreadsheetRows,
} from '@/lib/spreadsheet-helpers';
import type {
  BulkMailColumnTemplate,
  ImportColumnMappingItem,
  ImportDestinationField,
  ImportMappedRecord,
  ImportMappingPreset,
  ImportPresetScope,
  ImportValidationSummary,
  SpreadsheetParseResult,
} from '@/types/buildx';

export interface DataImportConfirmedPayload {
  fileName: string;
  worksheetName: string;
  records: ImportMappedRecord[];
  mappings: ImportColumnMappingItem[];
  customFields: ImportDestinationField[];
  summary: ImportValidationSummary;
}

export function DataImportMapper({
  scope,
  requiredFields = ['email', 'name'],
  checkDuplicateRollNumbers = false,
  confirmButtonLabel = 'Confirm Mapped Records',
  activeColumnTemplate = null,
  onConfirm,
}: {
  scope: ImportPresetScope;
  requiredFields?: string[];
  checkDuplicateRollNumbers?: boolean;
  confirmButtonLabel?: string;
  activeColumnTemplate?: BulkMailColumnTemplate | null;
  onConfirm: (payload: DataImportConfirmedPayload) => void;
}) {
  const { showToast } = useBuildX();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parseResult, setParseResult] = useState<SpreadsheetParseResult | null>(null);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [headerRowIndex, setHeaderRowIndex] = useState(0);

  const [customFields, setCustomFields] = useState<ImportDestinationField[]>([]);
  const [mappings, setMappings] = useState<ImportColumnMappingItem[]>([]);
  const [presets, setPresets] = useState<ImportMappingPreset[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');

  const [previewTab, setPreviewTab] = useState<'valid' | 'errors'>('valid');
  const [savePresetOpen, setSavePresetOpen] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [savingPreset, setSavingPreset] = useState(false);
  const [renamePresetTarget, setRenamePresetTarget] = useState<ImportMappingPreset | null>(null);
  const [renamePresetText, setRenamePresetText] = useState('');

  const [newCustomLabel, setNewCustomLabel] = useState('');
  const [editingCustomKey, setEditingCustomKey] = useState<string | null>(null);
  const [editingCustomLabel, setEditingCustomLabel] = useState('');

  const loadPresets = useCallback(async () => {
    try {
      const res = await fetch(`/api/imports/presets?scope=${encodeURIComponent(scope)}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { presets?: ImportMappingPreset[] };
      if (data.presets) setPresets(data.presets);
    } catch {
      // ignore initial preset fetch errors
    }
  }, [scope]);

  useEffect(() => {
    let active = true;
    fetch(`/api/imports/presets?scope=${encodeURIComponent(scope)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { presets?: ImportMappingPreset[] } | null) => {
        if (active && data?.presets) setPresets(data.presets);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [scope]);

  const effectiveRequiredFields = useMemo(() => {
    if (!activeColumnTemplate) return requiredFields;
    const tplReq = activeColumnTemplate.columns.filter((c) => c.required).map((c) => c.key);
    return Array.from(new Set([...requiredFields, ...tplReq]));
  }, [activeColumnTemplate, requiredFields]);

  const allDestinationFields = useMemo(() => {
    const baseMap = new Map<string, ImportDestinationField>();
    for (const f of DEFAULT_IMPORT_DESTINATION_FIELDS) {
      baseMap.set(f.key, {
        ...f,
        required: effectiveRequiredFields.includes(f.key),
      });
    }
    if (activeColumnTemplate) {
      for (const col of activeColumnTemplate.columns) {
        const existing = baseMap.get(col.key);
        baseMap.set(col.key, {
          key: col.key,
          label: col.label,
          required: col.required || effectiveRequiredFields.includes(col.key),
          isCustom: existing ? existing.isCustom : true,
          aliases: existing
            ? Array.from(new Set([...existing.aliases, col.label.toLowerCase(), col.key]))
            : [col.label.toLowerCase(), col.key],
        });
      }
    }
    for (const f of customFields) {
      if (!baseMap.has(f.key)) baseMap.set(f.key, f);
    }
    return [...baseMap.values()];
  }, [customFields, effectiveRequiredFields, activeColumnTemplate]);

  const activeWorksheet = useMemo(
    () => parseResult?.worksheets[sheetIdx] ?? null,
    [parseResult, sheetIdx],
  );

  const inspectedColumns = useMemo(() => {
    if (!activeWorksheet) return [];
    return inspectWorksheetColumns(activeWorksheet, headerRowIndex, allDestinationFields);
  }, [activeWorksheet, headerRowIndex, allDestinationFields]);

  const missingRequiredTemplateCols = useMemo(() => {
    if (!activeWorksheet) return [];
    const mappedKeys = new Set(mappings.map((m) => m.destinationKey));
    return allDestinationFields.filter(
      (f) => effectiveRequiredFields.includes(f.key) && !mappedKeys.has(f.key),
    );
  }, [activeWorksheet, mappings, allDestinationFields, effectiveRequiredFields]);

  const validationSummary = useMemo(() => {
    if (!activeWorksheet) {
      return {
        totalRows: 0,
        validRows: 0,
        invalidRows: 0,
        duplicateRows: 0,
        readyToImport: false,
        issues: [],
        validRecords: [],
      } satisfies ImportValidationSummary;
    }
    return validateAndMapSpreadsheetRows({
      worksheet: activeWorksheet,
      headerRowIndex,
      mappings,
      requiredFields: effectiveRequiredFields,
      checkDuplicateRollNumbers,
    });
  }, [activeWorksheet, headerRowIndex, mappings, effectiveRequiredFields, checkDuplicateRollNumbers]);

  const handleUploadFile = async (file: File) => {
    setParsing(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/imports/parse', { method: 'POST', body: fd });
      const data = (await res.json()) as {
        parseResult?: SpreadsheetParseResult;
        error?: string;
      };
      if (!res.ok || !data.parseResult) {
        showToast(data.error ?? 'Failed to read spreadsheet.', 'error');
        return;
      }
      const next = data.parseResult;
      setParseResult(next);
      setSheetIdx(0);
      setHeaderRowIndex(0);
      const ws = next.worksheets[0];
      if (ws) {
        const cols = inspectWorksheetColumns(ws, 0, allDestinationFields);
        setMappings(buildAutoMappingsFromColumns(cols, allDestinationFields));
      }
      showToast(`Parsed ${next.fileName} (${next.worksheets.length} worksheet(s)).`);
    } catch {
      showToast('Network error parsing spreadsheet.', 'error');
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSheetOrHeaderChange = (nextSheetIdx: number, nextHeaderIdx: number) => {
    setSheetIdx(nextSheetIdx);
    setHeaderRowIndex(nextHeaderIdx);
    const ws = parseResult?.worksheets[nextSheetIdx];
    if (ws) {
      const cols = inspectWorksheetColumns(ws, nextHeaderIdx, allDestinationFields);
      setMappings(buildAutoMappingsFromColumns(cols, allDestinationFields));
    }
  };

  const setColumnMapping = (colIndex: number, colHeader: string, destinationKey: string) => {
    setMappings((prev) => {
      const without = prev.filter((m) => m.sourceColumnIndex !== colIndex);
      if (!destinationKey || destinationKey === '__unmapped__') {
        return without;
      }
      const dest = allDestinationFields.find((f) => f.key === destinationKey);
      const nextItem: ImportColumnMappingItem = {
        sourceColumnIndex: colIndex,
        sourceHeader: colHeader,
        destinationKey,
        destinationLabel: dest?.label ?? destinationKey,
        isCustomField: dest?.isCustom,
        order: without.length,
      };
      return [...without, nextItem];
    });
  };

  const moveMappedColumnOrder = (colIndex: number, dir: -1 | 1) => {
    setMappings((prev) => {
      const ordered = [...prev].sort((a, b) => a.order - b.order);
      const pos = ordered.findIndex((m) => m.sourceColumnIndex === colIndex);
      if (pos === -1) return prev;
      const swapPos = pos + dir;
      if (swapPos < 0 || swapPos >= ordered.length) return prev;
      const temp = ordered[pos];
      ordered[pos] = ordered[swapPos];
      ordered[swapPos] = temp;
      return ordered.map((item, idx) => ({ ...item, order: idx }));
    });
  };

  const handleAddCustomField = () => {
    const label = newCustomLabel.trim();
    if (!label) return;
    const key = sanitizeFieldKey(label);
    if (allDestinationFields.some((f) => f.key === key)) {
      showToast(`Field "${key}" already exists.`, 'warning');
      return;
    }
    setCustomFields((prev) => [
      ...prev,
      { key, label, required: false, isCustom: true, aliases: [label.toLowerCase()] },
    ]);
    setNewCustomLabel('');
    showToast(`Added custom field "{{${key}}}".`);
  };

  const handleRenameCustomField = (oldKey: string) => {
    const label = editingCustomLabel.trim();
    if (!label) return;
    setCustomFields((prev) =>
      prev.map((f) => (f.key === oldKey ? { ...f, label } : f)),
    );
    setMappings((prev) =>
      prev.map((m) => (m.destinationKey === oldKey ? { ...m, destinationLabel: label } : m)),
    );
    setEditingCustomKey(null);
    setEditingCustomLabel('');
  };

  const handleApplyPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = presets.find((p) => p.id === presetId);
    if (!preset) return;
    if (preset.customFields?.length) {
      setCustomFields(preset.customFields);
    }
    if (!activeWorksheet) return;

    const mergedDestFields = [
      ...DEFAULT_IMPORT_DESTINATION_FIELDS,
      ...(preset.customFields ?? []),
    ];
    const destByKey = new Map(mergedDestFields.map((f) => [f.key, f]));
    const nextMappings: ImportColumnMappingItem[] = [];

    inspectedColumns.forEach((col) => {
      const normalizedHeader = col.headerName.toLowerCase();
      const matchedPresetItem =
        preset.mappings.find((pm) => pm.sourceHeader.toLowerCase() === normalizedHeader) ??
        preset.mappings.find((pm) => pm.sourceColumnIndex === col.index);
      if (matchedPresetItem && matchedPresetItem.destinationKey) {
        const dest = destByKey.get(matchedPresetItem.destinationKey);
        nextMappings.push({
          sourceColumnIndex: col.index,
          sourceHeader: col.headerName,
          destinationKey: matchedPresetItem.destinationKey,
          destinationLabel: dest?.label ?? matchedPresetItem.destinationLabel,
          isCustomField: dest?.isCustom ?? matchedPresetItem.isCustomField,
          order: matchedPresetItem.order,
        });
      }
    });

    setMappings(nextMappings);
    showToast(`Applied mapping preset "${preset.name}".`);
  };

  const handleSavePreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetNameInput.trim()) return;
    setSavingPreset(true);
    try {
      const res = await fetch('/api/imports/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_preset',
          name: presetNameInput.trim(),
          scope,
          mappings,
          customFields,
        }),
      });
      const data = (await res.json()) as { preset?: ImportMappingPreset; error?: string };
      if (!res.ok || !data.preset) {
        showToast(data.error ?? 'Failed to save mapping preset.', 'error');
        return;
      }
      setPresets((prev) => [data.preset!, ...prev]);
      setSelectedPresetId(data.preset.id);
      setPresetNameInput('');
      setSavePresetOpen(false);
      showToast(`Saved mapping preset "${data.preset.name}".`);
    } catch {
      showToast('Network error saving preset.', 'error');
    } finally {
      setSavingPreset(false);
    }
  };

  const handleRenamePreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamePresetTarget || !renamePresetText.trim()) return;
    try {
      const res = await fetch(`/api/imports/presets/${encodeURIComponent(renamePresetTarget.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: renamePresetText.trim() }),
      });
      const data = (await res.json()) as { preset?: ImportMappingPreset; error?: string };
      if (!res.ok || !data.preset) {
        showToast(data.error ?? 'Failed to rename preset.', 'error');
        return;
      }
      setPresets((prev) => prev.map((p) => (p.id === data.preset!.id ? data.preset! : p)));
      setRenamePresetTarget(null);
      showToast('Preset renamed.');
    } catch {
      showToast('Network error renaming preset.', 'error');
    }
  };

  const handleDeletePreset = async (presetId: string) => {
    try {
      const res = await fetch(`/api/imports/presets/${encodeURIComponent(presetId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) return;
      setPresets((prev) => prev.filter((p) => p.id !== presetId));
      if (selectedPresetId === presetId) setSelectedPresetId('');
      showToast('Mapping preset deleted.');
    } catch {
      showToast('Failed to delete preset.', 'error');
    }
  };

  const handleConfirmImport = async () => {
    if (!parseResult || !activeWorksheet || !validationSummary.readyToImport) return;
    try {
      await fetch('/api/imports/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'record_job',
          scope,
          fileName: parseResult.fileName,
          worksheetName: activeWorksheet.name,
          summary: validationSummary,
        }),
      });
    } catch {
      // Non-blocking audit log recording
    }
    onConfirm({
      fileName: parseResult.fileName,
      worksheetName: activeWorksheet.name,
      records: validationSummary.validRecords,
      mappings,
      customFields,
      summary: validationSummary,
    });
  };

  const orderedMappings = useMemo(
    () => [...mappings].sort((a, b) => a.order - b.order),
    [mappings],
  );

  return (
    <div className="space-y-4">
      {/* 1. Drag & Drop Upload Box */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                <FileSpreadsheet className="h-4 w-4 text-[#1a73e8]" />
                Excel / CSV Import &amp; Column Mapping Engine
              </CardTitle>
              <CardDescription className="text-xs">
                Upload .xlsx or .csv with any column names or order. Macros are blocked automatically.
              </CardDescription>
            </div>
            {parseResult && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setParseResult(null);
                  setMappings([]);
                  setSelectedPresetId('');
                }}
                className="gap-1.5 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Upload Different File
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent>
          {!parseResult ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files[0];
                if (file) void handleUploadFile(file);
              }}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
                dragging
                  ? 'border-[#1a73e8] bg-[#eef5ff]'
                  : 'border-blue-200/80 bg-[#f8faff] hover:border-[#1a73e8]/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,.tsv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadFile(file);
                }}
              />
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6f0ff] text-[#1a73e8]">
                <Upload className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-900">
                {parsing ? 'Parsing spreadsheet…' : 'Drop an Excel (.xlsx) or CSV file here'}
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Supports multi-sheet workbooks, custom header rows, automatic column matching, duplicate detection, and reusable mapping presets.
              </p>
              <Button
                type="button"
                disabled={parsing}
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 gap-1.5 text-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                Browse Spreadsheet
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Worksheet, Header Row & Presets Controls */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-blue-100 bg-[#f6f9ff] p-3.5 md:grid-cols-12">
                <div className="space-y-1 md:col-span-3">
                  <Label className="text-[11px] text-slate-600">Worksheet</Label>
                  <Select
                    value={String(sheetIdx)}
                    onValueChange={(v) => v && handleSheetOrHeaderChange(Number(v), 0)}
                  >
                    <SelectTrigger className="h-8 bg-white text-xs">
                      <SelectValue>{activeWorksheet?.name ?? 'Sheet'}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {parseResult.worksheets.map((ws, idx) => (
                        <SelectItem key={ws.name + idx} value={String(idx)}>
                          {ws.name} ({ws.rowCount} rows)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1 md:col-span-2">
                  <Label className="text-[11px] text-slate-600">Header Row</Label>
                  <Select
                    value={String(headerRowIndex)}
                    onValueChange={(v) => v && handleSheetOrHeaderChange(sheetIdx, Number(v))}
                  >
                    <SelectTrigger className="h-8 bg-white text-xs">
                      <SelectValue>{`Row ${headerRowIndex + 1}`}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from(
                        { length: Math.min(8, activeWorksheet?.rows.length ?? 1) },
                        (_, idx) => (
                          <SelectItem key={idx} value={String(idx)}>
                            Row {idx + 1}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1 md:col-span-4">
                  <Label className="text-[11px] text-slate-600">Mapping Preset</Label>
                  <Select
                    value={selectedPresetId}
                    onValueChange={(v) => v && handleApplyPreset(v)}
                  >
                    <SelectTrigger className="h-8 bg-white text-xs">
                      <SelectValue placeholder="Choose saved preset…">
                        {presets.find((p) => p.id === selectedPresetId)?.name ?? 'Choose saved preset…'}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {presets.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end gap-1.5 md:col-span-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSavePresetOpen(true)}
                    className="h-8 flex-1 gap-1 bg-white text-xs"
                  >
                    <Bookmark className="h-3.5 w-3.5 text-[#1a73e8]" />
                    Save Mapping
                  </Button>
                  {selectedPresetId && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label="Rename selected preset"
                        onClick={() => {
                          const target = presets.find((p) => p.id === selectedPresetId);
                          if (target) {
                            setRenamePresetTarget(target);
                            setRenamePresetText(target.name);
                          }
                        }}
                        className="bg-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label="Delete selected preset"
                        onClick={() => void handleDeletePreset(selectedPresetId)}
                        className="bg-white text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {/* Custom Field Creator */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-700">Custom Destination Fields:</span>
                  {customFields.length === 0 ? (
                    <span className="text-slate-400">None added yet</span>
                  ) : (
                    customFields.map((cf) => (
                      <span
                        key={cf.key}
                        className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-[#eef5ff] px-2.5 py-0.5 text-[11px] font-medium text-[#1d4ed8]"
                      >
                        {editingCustomKey === cf.key ? (
                          <>
                            <input
                              type="text"
                              value={editingCustomLabel}
                              onChange={(e) => setEditingCustomLabel(e.target.value)}
                              className="w-24 rounded border border-blue-300 bg-white px-1 text-[11px] text-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => handleRenameCustomField(cf.key)}
                              className="font-bold text-emerald-700 cursor-pointer"
                            >
                              Save
                            </button>
                          </>
                        ) : (
                          <>
                            <span>
                              {cf.label} <span className="font-mono opacity-75">({`{{${cf.key}}}`})</span>
                            </span>
                            <button
                              type="button"
                              aria-label={`Rename ${cf.label}`}
                              onClick={() => {
                                setEditingCustomKey(cf.key);
                                setEditingCustomLabel(cf.label);
                              }}
                              className="hover:text-slate-900 cursor-pointer"
                            >
                              <Pencil className="h-2.5 w-2.5" />
                            </button>
                          </>
                        )}
                      </span>
                    ))
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <Input
                    type="text"
                    value={newCustomLabel}
                    onChange={(e) => setNewCustomLabel(e.target.value)}
                    placeholder="Add custom field (e.g. Track)"
                    className="h-8 w-48 text-xs"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddCustomField}
                    className="h-8 gap-1 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Field
                  </Button>
                </div>
              </div>

              {/* Left / Right Column Mapping Workbench */}
              <div className="overflow-hidden rounded-xl border border-slate-200/80">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-4">Uploaded Column (Left)</TableHead>
                      <TableHead className="px-4">Sample Values &amp; Type</TableHead>
                      <TableHead className="px-4">Destination Field (Right)</TableHead>
                      <TableHead className="px-4">Status &amp; Order</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inspectedColumns.map((col) => {
                      const mappedItem = mappings.find((m) => m.sourceColumnIndex === col.index);
                      return (
                        <TableRow key={col.index}>
                          <TableCell className="px-4 py-3 font-semibold text-slate-900">
                            {col.headerName}
                          </TableCell>
                          <TableCell className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-600">
                                {col.detectedType}
                              </span>
                              <span className="max-w-xs truncate text-[11px] text-slate-500">
                                {col.sampleValues.join(' · ') || 'No sample values'}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <Select
                                value={mappedItem?.destinationKey ?? '__unmapped__'}
                                onValueChange={(val) =>
                                  val && setColumnMapping(col.index, col.headerName, val)
                                }
                              >
                                <SelectTrigger className="h-8 w-52 bg-white text-xs">
                                  <SelectValue>
                                    {mappedItem
                                      ? allDestinationFields.find((f) => f.key === mappedItem.destinationKey)
                                          ?.label ?? mappedItem.destinationLabel
                                      : 'Ignore / Unmapped'}
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="__unmapped__">Ignore / Unmapped</SelectItem>
                                  {allDestinationFields.map((field) => (
                                    <SelectItem key={field.key} value={field.key}>
                                      {field.label} {field.required ? '(Required)' : ''}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {mappedItem && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Clear mapping for ${col.headerName}`}
                                  onClick={() =>
                                    setColumnMapping(col.index, col.headerName, '__unmapped__')
                                  }
                                >
                                  <X className="h-3.5 w-3.5 text-slate-400" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="px-4 py-3">
                            {mappedItem ? (
                              <div className="flex items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Mapped
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label="Move column earlier"
                                  onClick={() => moveMappedColumnOrder(col.index, -1)}
                                  className="h-6 w-6"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label="Move column later"
                                  onClick={() => moveMappedColumnOrder(col.index, 1)}
                                  className="h-6 w-6"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </Button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">Not mapped</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Validation Summary Counters */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs">
                  <p className="text-slate-500">Total Rows</p>
                  <p className="mt-0.5 font-display text-lg font-bold text-slate-900 tabular-nums">
                    {validationSummary.totalRows}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs">
                  <p className="text-emerald-700">Valid Rows</p>
                  <p className="mt-0.5 font-display text-lg font-bold text-emerald-800 tabular-nums">
                    {validationSummary.validRows}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2.5 text-xs">
                  <p className="text-rose-700">Invalid Rows</p>
                  <p className="mt-0.5 font-display text-lg font-bold text-rose-800 tabular-nums">
                    {validationSummary.invalidRows}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs">
                  <p className="text-amber-800">Duplicates</p>
                  <p className="mt-0.5 font-display text-lg font-bold text-amber-900 tabular-nums">
                    {validationSummary.duplicateRows}
                  </p>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-[#eef5ff] px-3 py-2.5 text-xs">
                  <div>
                    <p className="text-[#1d4ed8]">Ready Status</p>
                    <p className="mt-0.5 font-bold text-slate-900">
                      {validationSummary.readyToImport ? 'Ready to Import' : 'Needs Review'}
                    </p>
                  </div>
                  {validationSummary.readyToImport ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-amber-600" />
                  )}
                </div>
              </div>

              {/* Preview Valid vs Invalid Rows */}
              <div className="overflow-hidden rounded-xl border border-slate-200/80">
                <Tabs
                  value={previewTab}
                  onValueChange={(v) => setPreviewTab(v as 'valid' | 'errors')}
                >
                  <div className="px-4 pt-1">
                    <TabsList>
                      <TabsTrigger value="valid">
                        Preview Mapped Data ({validationSummary.validRows})
                      </TabsTrigger>
                      <TabsTrigger value="errors">
                        Validation Issues ({validationSummary.issues.length})
                      </TabsTrigger>
                    </TabsList>
                  </div>

                  <TabsContent value="valid" className="max-h-60 overflow-auto p-0">
                    {validationSummary.validRecords.length === 0 ? (
                      <p className="p-6 text-center text-xs text-slate-500">
                        Map required columns (such as Recipient Email) to preview validated records.
                      </p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="px-4">Row</TableHead>
                            {orderedMappings.map((m) => (
                              <TableHead key={m.destinationKey} className="px-4">
                                {m.destinationLabel}
                              </TableHead>
                            ))}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {validationSummary.validRecords.slice(0, 25).map((rec) => (
                            <TableRow key={rec.rowNumber}>
                              <TableCell className="px-4 py-2 font-mono text-[11px] text-slate-500">
                                {rec.rowNumber}
                              </TableCell>
                              {orderedMappings.map((m) => {
                                const val =
                                  m.destinationKey === 'name'
                                    ? rec.name
                                    : m.destinationKey === 'email'
                                      ? rec.email
                                      : m.destinationKey === 'phone'
                                        ? rec.phone
                                        : m.destinationKey === 'roll_number'
                                          ? rec.rollNumber
                                          : m.destinationKey === 'department'
                                            ? rec.department
                                            : m.destinationKey === 'certificate_category'
                                              ? rec.certificateCategory
                                              : rec.customFields[m.destinationKey];
                                return (
                                  <TableCell key={m.destinationKey} className="px-4 py-2 text-xs text-slate-800">
                                    {val || '—'}
                                  </TableCell>
                                );
                              })}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </TabsContent>

                  <TabsContent value="errors" className="max-h-60 overflow-auto p-0">
                    {missingRequiredTemplateCols.length > 0 && (
                      <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
                        Missing required columns:{' '}
                        <strong>
                          {missingRequiredTemplateCols.map((c) => c.label).join(', ')}
                        </strong>
                      </div>
                    )}
                    {validationSummary.issues.length === 0 ? (
                      <p className="p-6 text-center text-xs text-emerald-700">
                        No validation errors, conflicts, or duplicate rows detected.
                      </p>
                    ) : (
                      <div>
                        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-2">
                          <span className="text-[11px] font-medium text-slate-600">
                            Showing {Math.min(50, validationSummary.issues.length)} of{' '}
                            {validationSummary.issues.length} validation issue(s)
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const lines = [
                                '"Row","Type","Message"',
                                ...validationSummary.issues.map(
                                  (i) =>
                                    `"${i.rowNumber}","${String(i.type).replace(/"/g, '""')}","${String(i.message).replace(/"/g, '""')}"`,
                                ),
                              ];
                              const blob = new Blob([lines.join('\r\n')], {
                                type: 'text/csv;charset=utf-8',
                              });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `validation-errors-${Date.now()}.csv`;
                              a.click();
                              URL.revokeObjectURL(url);
                            }}
                            className="h-7 gap-1 text-[11px]"
                          >
                            <Download className="h-3 w-3" /> Export Error Report CSV
                          </Button>
                        </div>
                        <ul className="divide-y divide-slate-100 text-xs">
                          {validationSummary.issues.slice(0, 50).map((issue, idx) => (
                            <li key={idx} className="flex items-start gap-2.5 px-4 py-2.5">
                              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                              <div>
                                <p className="font-semibold text-slate-900">{issue.message}</p>
                                <p className="text-[11px] text-slate-500">
                                  Row {issue.rowNumber} · {issue.type.replace(/_/g, ' ')}
                                </p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500">
                  File: <strong className="text-slate-800">{parseResult.fileName}</strong> · Sheet:{' '}
                  <strong className="text-slate-800">{activeWorksheet?.name}</strong>
                </p>
                <Button
                  type="button"
                  disabled={!validationSummary.readyToImport}
                  onClick={() => void handleConfirmImport()}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {confirmButtonLabel} ({validationSummary.validRows})
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Save Mapping Preset Dialog */}
      <Dialog open={savePresetOpen} onOpenChange={setSavePresetOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save Mapping Preset</DialogTitle>
            <DialogDescription className="text-xs">
              Reuse this column mapping layout on future Excel or CSV uploads.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSavePreset} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="preset-name" className="text-xs">
                Preset Name
              </Label>
              <Input
                id="preset-name"
                value={presetNameInput}
                onChange={(e) => setPresetNameInput(e.target.value)}
                placeholder="e.g. Hackathon Participants Format"
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSavePresetOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingPreset || !presetNameInput.trim()}>
                {savingPreset ? 'Saving…' : 'Save Preset'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename Preset Dialog */}
      <Dialog
        open={Boolean(renamePresetTarget)}
        onOpenChange={(open) => !open && setRenamePresetTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rename Mapping Preset</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRenamePreset} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rename-preset-name" className="text-xs">
                Preset Name
              </Label>
              <Input
                id="rename-preset-name"
                value={renamePresetText}
                onChange={(e) => setRenamePresetText(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenamePresetTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!renamePresetText.trim()}>
                Save Name
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
