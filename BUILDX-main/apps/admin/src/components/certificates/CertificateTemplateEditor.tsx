'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Award,
  Check,
  Eye,
  ImagePlus,
  Plus,
  QrCode,
  Redo2,
  Save,
  Signature,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input-primitives';
import { renderPersonalizedTemplate } from '@/lib/spreadsheet-helpers';
import type {
  CertificateTemplate,
  CertificateTemplateElement,
  CertificateTemplateElementType,
} from '@/types/buildx';

const SAMPLE_PREVIEW_VALUES: Record<string, string> = {
  student_name: 'Aarav Sharma',
  roll_number: '24CSE014',
  email: 'aarav.sharma@buildx.edu',
  department: 'CSE',
  event_name: 'BuildX Winter Innovation Hackathon 2026',
  event_date: '2026-12-18',
  certificate_type: 'Winner Certificate',
  certificate_id: 'BX-CERT-2026-000105',
  organization_name: 'Google Developer Groups',
  organizer_name: 'Dr. M. Sreenivasulu',
  venue: 'Main Auditorium, SVCE',
  event_category: 'Hackathon',
  academic_year: '3',
  registration_id: 'BX-REG-00412',
  attendance_status: 'Present',
  issue_date: '2026-12-20',
};

const DYNAMIC_PLACEHOLDERS = [
  '{{student_name}}',
  '{{roll_number}}',
  '{{email}}',
  '{{department}}',
  '{{event_name}}',
  '{{event_date}}',
  '{{certificate_type}}',
  '{{certificate_id}}',
  '{{organization_name}}',
  '{{organizer_name}}',
  '{{venue}}',
  '{{event_category}}',
  '{{academic_year}}',
  '{{registration_id}}',
  '{{attendance_status}}',
  '{{issue_date}}',
];

const DEFAULT_ELEMENTS: CertificateTemplateElement[] = [
  {
    id: 'el-logo',
    type: 'logo',
    label: 'Institution Logo',
    content: 'BuildX Innovation Console',
    xPercent: 34,
    yPercent: 9,
    widthPercent: 32,
    heightPercent: 8,
    fontFamily: 'Helvetica',
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1a73e8',
    align: 'center',
  },
  {
    id: 'el-heading',
    type: 'placeholder',
    label: 'Certificate Title',
    content: '{{certificate_type}}',
    xPercent: 12,
    yPercent: 20,
    widthPercent: 76,
    heightPercent: 9,
    fontFamily: 'Times',
    fontSize: 28,
    fontWeight: 'bold',
    color: '#0f172a',
    align: 'center',
  },
  {
    id: 'el-subtitle',
    type: 'text',
    label: 'Subtitle',
    content: 'This certificate is proudly presented to',
    xPercent: 15,
    yPercent: 33,
    widthPercent: 70,
    heightPercent: 6,
    fontFamily: 'Helvetica',
    fontSize: 13,
    fontWeight: 'normal',
    color: '#475569',
    align: 'center',
  },
  {
    id: 'el-name',
    type: 'placeholder',
    label: 'Student Name',
    content: '{{student_name}}',
    xPercent: 10,
    yPercent: 41,
    widthPercent: 80,
    heightPercent: 11,
    fontFamily: 'Times',
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1d4ed8',
    align: 'center',
  },
  {
    id: 'el-meta',
    type: 'placeholder',
    label: 'Roll & Department',
    content: 'Roll No: {{roll_number}}  |  Department of {{department}}',
    xPercent: 15,
    yPercent: 53,
    widthPercent: 70,
    heightPercent: 6,
    fontFamily: 'Helvetica',
    fontSize: 12,
    fontWeight: 'bold',
    color: '#334155',
    align: 'center',
  },
  {
    id: 'el-body',
    type: 'placeholder',
    label: 'Achievement Body',
    content: 'for outstanding participation in {{event_name}} held on {{event_date}}.',
    xPercent: 12,
    yPercent: 61,
    widthPercent: 76,
    heightPercent: 9,
    fontFamily: 'Helvetica',
    fontSize: 13,
    fontWeight: 'normal',
    color: '#1e293b',
    align: 'center',
  },
  {
    id: 'el-sig',
    type: 'signature',
    label: 'Authorized Signatory',
    content: 'Principal & Head of Innovation',
    xPercent: 10,
    yPercent: 77,
    widthPercent: 28,
    heightPercent: 10,
    fontFamily: 'Helvetica',
    fontSize: 11,
    fontWeight: 'bold',
    color: '#0f172a',
    align: 'center',
  },
  {
    id: 'el-id',
    type: 'placeholder',
    label: 'Certificate ID',
    content: 'Certificate ID: {{certificate_id}}',
    xPercent: 39,
    yPercent: 83,
    widthPercent: 32,
    heightPercent: 6,
    fontFamily: 'Courier',
    fontSize: 10,
    fontWeight: 'bold',
    color: '#475569',
    align: 'center',
  },
  {
    id: 'el-qr',
    type: 'qr',
    label: 'Verification QR Code',
    content: '{{certificate_id}}',
    xPercent: 79,
    yPercent: 72,
    widthPercent: 13,
    heightPercent: 18,
    fontFamily: 'Helvetica',
    fontSize: 9,
    fontWeight: 'normal',
    color: '#0f172a',
    align: 'center',
  },
];

interface CertificateTemplateEditorProps {
  initialTemplate?: CertificateTemplate | null;
  onSave: (payload: {
    id?: string;
    name: string;
    description: string;
    backgroundAssetId?: string | null;
    backgroundFileName?: string | null;
    backgroundMimeType?: string | null;
    backgroundPreviewUrl?: string | null;
    elements: CertificateTemplateElement[];
  }) => Promise<void>;
  onCancel?: () => void;
}

export function CertificateTemplateEditor({
  initialTemplate,
  onSave,
  onCancel,
}: CertificateTemplateEditorProps) {
  const [name, setName] = useState(initialTemplate?.name ?? 'BuildX Executive Landscape Template');
  const [description, setDescription] = useState(
    initialTemplate?.description ?? 'Reusable institutional A4 landscape certificate layout.',
  );
  const [bgAssetId, setBgAssetId] = useState<string | null>(
    initialTemplate?.backgroundAssetId ?? null,
  );
  const [bgFileName, setBgFileName] = useState<string | null>(
    initialTemplate?.backgroundFileName ?? null,
  );
  const [bgMimeType, setBgMimeType] = useState<string | null>(
    initialTemplate?.backgroundMimeType ?? null,
  );
  const [bgPreviewUrl, setBgPreviewUrl] = useState<string | null>(
    initialTemplate?.backgroundPreviewUrl ?? null,
  );
  const [elements, setElements] = useState<CertificateTemplateElement[]>(
    initialTemplate?.elements && initialTemplate.elements.length > 0
      ? initialTemplate.elements
      : DEFAULT_ELEMENTS,
  );
  const [history, setHistory] = useState<CertificateTemplateElement[][]>([
    initialTemplate?.elements && initialTemplate.elements.length > 0
      ? initialTemplate.elements
      : DEFAULT_ELEMENTS,
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [selectedId, setSelectedId] = useState<string>(elements[0]?.id ?? '');
  const [previewSampleData, setPreviewSampleData] = useState(true);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadNote, setUploadNote] = useState('');

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const elMediaInputRef = useRef<HTMLInputElement | null>(null);
  const elementsRef = useRef(elements);
  useEffect(() => {
    elementsRef.current = elements;
  }, [elements]);

  const pushHistory = (nextState: CertificateTemplateElement[]) => {
    setHistory((prev) => [...prev.slice(0, historyIdx + 1), nextState].slice(-30));
    setHistoryIdx((idx) => Math.min(29, idx + 1));
  };

  const handleUndo = () => {
    if (historyIdx <= 0) return;
    const prevState = history[historyIdx - 1];
    if (!prevState) return;
    setElements(prevState);
    setHistoryIdx(historyIdx - 1);
  };

  const handleRedo = () => {
    if (historyIdx >= history.length - 1) return;
    const nextState = history[historyIdx + 1];
    if (!nextState) return;
    setElements(nextState);
    setHistoryIdx(historyIdx + 1);
  };

  const selectedElement = useMemo(
    () => elements.find((e) => e.id === selectedId) ?? elements[0] ?? null,
    [elements, selectedId],
  );

  const updateElement = (
    id: string,
    patch: Partial<CertificateTemplateElement>,
    recordUndo = true,
  ) => {
    setElements((prev) => {
      const next = prev.map((el) => (el.id === id ? { ...el, ...patch } : el));
      if (recordUndo) pushHistory(next);
      return next;
    });
  };

  const addElement = (type: CertificateTemplateElementType) => {
    const id = `el-${Date.now()}`;
    const defaults: Record<CertificateTemplateElementType, Partial<CertificateTemplateElement>> = {
      text: {
        label: 'Custom Text',
        content: 'BuildX Innovation Council',
        fontSize: 14,
        yPercent: 48,
      },
      placeholder: {
        label: 'Dynamic Field',
        content: '{{student_name}}',
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1d4ed8',
        yPercent: 44,
      },
      logo: {
        label: 'Logo / Emblem',
        content: 'BuildX Academy',
        fontSize: 12,
        fontWeight: 'bold',
        widthPercent: 24,
        heightPercent: 10,
        yPercent: 10,
      },
      signature: {
        label: 'Signature Block',
        content: 'Event Convener',
        fontSize: 11,
        fontWeight: 'bold',
        widthPercent: 25,
        heightPercent: 10,
        yPercent: 78,
      },
      qr: {
        label: 'QR Verification',
        content: '{{certificate_id}}',
        widthPercent: 12,
        heightPercent: 17,
        xPercent: 80,
        yPercent: 73,
      },
    };
    const spec = defaults[type];
    const next: CertificateTemplateElement = {
      id,
      type,
      label: spec.label ?? 'Element',
      content: spec.content ?? '',
      xPercent: spec.xPercent ?? 25,
      yPercent: spec.yPercent ?? 50,
      widthPercent: spec.widthPercent ?? 50,
      heightPercent: spec.heightPercent ?? 8,
      fontFamily: 'Helvetica',
      fontSize: spec.fontSize ?? 14,
      fontWeight: spec.fontWeight ?? 'normal',
      color: spec.color ?? '#0f172a',
      align: 'center',
    };
    setElements((prev) => {
      const updated = [...prev, next];
      pushHistory(updated);
      return updated;
    });
    setSelectedId(id);
  };

  const removeElement = (id: string) => {
    setElements((prev) => {
      const filtered = prev.filter((e) => e.id !== id);
      pushHistory(filtered);
      if (selectedId === id) {
        setSelectedId(filtered[0]?.id ?? '');
      }
      return filtered;
    });
  };

  const uploadAssetFile = async (file: File): Promise<{
    id: string;
    fileName: string;
    mimeType: string;
    previewUrl: string;
    note?: string;
  } | null> => {
    setUploadingAsset(true);
    setUploadError('');
    setUploadNote('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/certificates/templates/assets', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as {
        id?: string;
        fileName?: string;
        mimeType?: string;
        previewUrl?: string;
        note?: string;
        error?: string;
      };
      if (!res.ok || !data.id) {
        setUploadError(data.error ?? 'Upload failed.');
        return null;
      }
      if (data.note) setUploadNote(data.note);
      return {
        id: data.id,
        fileName: data.fileName ?? file.name,
        mimeType: data.mimeType ?? file.type,
        previewUrl: data.previewUrl ?? '',
        note: data.note,
      };
    } catch {
      setUploadError('Network error uploading asset.');
      return null;
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleBackgroundUpload = async (file: File) => {
    const uploaded = await uploadAssetFile(file);
    if (!uploaded) return;
    setBgAssetId(uploaded.id);
    setBgFileName(uploaded.fileName);
    setBgMimeType(uploaded.mimeType);
    setBgPreviewUrl(uploaded.previewUrl);
  };

  const handleElementMediaUpload = async (file: File) => {
    if (!selectedElement) return;
    const uploaded = await uploadAssetFile(file);
    if (!uploaded) return;
    updateElement(selectedElement.id, { content: uploaded.id });
  };

  const handleDragStartElement = (
    e: React.PointerEvent<HTMLDivElement>,
    el: CertificateTemplateElement,
  ) => {
    e.stopPropagation();
    setSelectedId(el.id);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const initXPct = el.xPercent;
    const initYPct = el.yPercent;

    const onMove = (moveEvt: PointerEvent) => {
      const dxPct = ((moveEvt.clientX - startX) / rect.width) * 100;
      const dyPct = ((moveEvt.clientY - startY) / rect.height) * 100;
      const nextX = Math.max(0, Math.min(100 - el.widthPercent, Math.round(initXPct + dxPct)));
      const nextY = Math.max(0, Math.min(100 - el.heightPercent, Math.round(initYPct + dyPct)));
      updateElement(el.id, { xPercent: nextX, yPercent: nextY }, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      pushHistory(elementsRef.current);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      await onSave({
        id: initialTemplate?.id,
        name,
        description,
        backgroundAssetId: bgAssetId,
        backgroundFileName: bgFileName,
        backgroundMimeType: bgMimeType,
        backgroundPreviewUrl: bgPreviewUrl,
        elements,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="tpl-name" className="text-xs font-medium">
            Template Name
          </Label>
          <Input
            id="tpl-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. BuildX Executive Hackathon Certificate"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tpl-desc" className="text-xs font-medium">
            Description
          </Label>
          <Input
            id="tpl-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Reusable template description"
          />
        </div>
      </div>

      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-slate-600">Add element:</span>
          <Button type="button" size="sm" variant="outline" onClick={() => addElement('text')} className="h-8 gap-1 text-xs">
            <Type className="h-3.5 w-3.5" /> Text
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => addElement('placeholder')} className="h-8 gap-1 text-xs">
            <Sparkles className="h-3.5 w-3.5" /> Placeholder
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => addElement('logo')} className="h-8 gap-1 text-xs">
            <Award className="h-3.5 w-3.5" /> Logo
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => addElement('signature')} className="h-8 gap-1 text-xs">
            <Signature className="h-3.5 w-3.5" /> Signature
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => addElement('qr')} className="h-8 gap-1 text-xs">
            <QrCode className="h-3.5 w-3.5" /> QR Code
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={bgInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.pdf,.pptx"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleBackgroundUpload(file);
              e.target.value = '';
            }}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={historyIdx <= 0}
            onClick={handleUndo}
            title="Undo"
            className="h-8 px-2 text-xs"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={historyIdx >= history.length - 1}
            onClick={handleRedo}
            title="Redo"
            className="h-8 px-2 text-xs"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </Button>
          <div className="flex items-center rounded-md border border-slate-200 bg-slate-50 px-1">
            <button
              type="button"
              onClick={() => setZoomPercent((z) => Math.max(50, z - 25))}
              className="p-1 text-slate-600 hover:text-slate-900"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-semibold text-slate-700">{zoomPercent}%</span>
            <button
              type="button"
              onClick={() => setZoomPercent((z) => Math.min(125, z + 25))}
              className="p-1 text-slate-600 hover:text-slate-900"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={uploadingAsset}
            onClick={() => bgInputRef.current?.click()}
            className="h-8 gap-1.5 text-xs"
          >
            <Upload className="h-3.5 w-3.5" />
            {bgFileName ? `BG: ${bgFileName.slice(0, 18)}` : 'Upload Background (PNG/JPG/PDF)'}
          </Button>
          {bgAssetId && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setBgAssetId(null);
                setBgFileName(null);
                setBgMimeType(null);
                setBgPreviewUrl(null);
              }}
              className="h-8 text-xs text-rose-600"
            >
              Clear BG
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant={previewSampleData ? 'default' : 'outline'}
            onClick={() => setPreviewSampleData((v) => !v)}
            className="h-8 gap-1.5 text-xs"
          >
            <Eye className="h-3.5 w-3.5" />
            {previewSampleData ? 'Sample Preview On' : 'Showing Placeholders'}
          </Button>
        </div>
      </div>

      {uploadError && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {uploadError}
        </p>
      )}
      {uploadNote && (
        <p className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
          {uploadNote}
        </p>
      )}

      {/* Visual Canvas + Inspector */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Interactive Landscape Canvas */}
        <div className="xl:col-span-8">
          <div className="overflow-auto rounded-2xl border border-slate-200 bg-slate-100/80 p-3 sm:p-5">
            <div
              ref={canvasRef}
              className="relative mx-auto aspect-[842/595] overflow-hidden rounded-lg bg-[#fbfdff] shadow-md select-none origin-top"
              style={{
                width: `${zoomPercent}%`,
                backgroundImage:
                  bgPreviewUrl && !bgMimeType?.includes('pdf') && !bgMimeType?.includes('presentation')
                    ? `url(${bgPreviewUrl})`
                    : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              {bgPreviewUrl && bgMimeType?.includes('pdf') && (
                <object
                  data={bgPreviewUrl}
                  type="application/pdf"
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-95"
                  aria-label="PDF Certificate Backdrop"
                />
              )}
              {/* Default Institutional Vector Border if no background image */}
              {(!bgPreviewUrl || bgMimeType?.includes('presentation')) && (
                <>
                  <div className="pointer-events-none absolute inset-3 rounded border-[3px] border-[#1a73e8]" />
                  <div className="pointer-events-none absolute inset-5 rounded border border-blue-300" />
                  <div className="pointer-events-none absolute top-5 right-5 left-5 h-3 bg-[#1a73e8]" />
                  {bgMimeType?.includes('pdf') && (
                    <span className="pointer-events-none absolute top-9 right-7 rounded bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 border border-blue-200">
                      PDF Backdrop: {bgFileName}
                    </span>
                  )}
                </>
              )}

              {elements.map((el) => {
                const isSelected = el.id === selectedElement?.id;
                const displayText = previewSampleData
                  ? renderPersonalizedTemplate(el.content, SAMPLE_PREVIEW_VALUES)
                  : el.content;

                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => handleDragStartElement(e, el)}
                    className={`absolute cursor-move rounded transition-shadow ${
                      isSelected
                        ? 'ring-2 ring-[#1a73e8] bg-blue-50/20 z-20'
                        : 'hover:ring-1 hover:ring-blue-400/70 z-10'
                    }`}
                    style={{
                      left: `${el.xPercent}%`,
                      top: `${el.yPercent}%`,
                      width: `${el.widthPercent}%`,
                      height: `${el.heightPercent}%`,
                    }}
                  >
                    {el.type === 'qr' ? (
                      <div className="flex h-full w-full flex-col items-center justify-center rounded border border-slate-300 bg-white p-1">
                        <QrCode className="h-full w-full max-h-14 text-slate-900" />
                      </div>
                    ) : el.type === 'signature' ? (
                      <div className="flex h-full flex-col justify-end pb-1">
                        {el.content.startsWith('med-') ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`/api/certificates/templates/assets?id=${encodeURIComponent(el.content)}`}
                            alt={el.label}
                            className="mx-auto max-h-full object-contain"
                          />
                        ) : (
                          <>
                            <div className="mx-auto mb-1 w-4/5 border-b border-slate-500" />
                            <p
                              className="truncate px-1"
                              style={{
                                fontFamily:
                                  el.fontFamily === 'Times'
                                    ? 'Georgia, serif'
                                    : el.fontFamily === 'Courier'
                                      ? 'monospace'
                                      : 'inherit',
                                fontSize: `${Math.max(8, el.fontSize * 0.85)}px`,
                                fontWeight: el.fontWeight,
                                color: el.color,
                                textAlign: el.align,
                              }}
                            >
                              {displayText}
                            </p>
                          </>
                        )}
                      </div>
                    ) : el.type === 'logo' && el.content.startsWith('med-') ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/certificates/templates/assets?id=${encodeURIComponent(el.content)}`}
                        alt={el.label}
                        className="mx-auto max-h-full object-contain"
                      />
                    ) : (
                      <div
                        className="flex h-full w-full items-center px-1 leading-tight break-words"
                        style={{
                          fontFamily:
                            el.fontFamily === 'Times'
                              ? 'Georgia, serif'
                              : el.fontFamily === 'Courier'
                                ? 'monospace'
                                : 'inherit',
                          fontSize: `${Math.max(8, el.fontSize * 0.78)}px`,
                          fontWeight: el.fontWeight,
                          letterSpacing: el.letterSpacing ? `${el.letterSpacing}px` : undefined,
                          color: el.color,
                          textAlign: el.align,
                          justifyContent:
                            el.align === 'center'
                              ? 'center'
                              : el.align === 'right'
                                ? 'flex-end'
                                : 'flex-start',
                        }}
                      >
                        {el.type === 'logo' ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#1a73e8] text-[9px] font-bold text-white">
                              BX
                            </span>
                            <span>{displayText}</span>
                          </span>
                        ) : (
                          displayText
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-2.5 text-center text-[11px] text-slate-500">
              Drag any element directly on the certificate canvas to reposition, or fine-tune using controls on the right.
            </p>
          </div>
        </div>

        {/* Right Element Inspector */}
        <div className="xl:col-span-4 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-xs font-semibold text-slate-900">
                Element Properties ({elements.length} total)
              </h3>
              {selectedElement && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => removeElement(selectedElement.id)}
                  className="h-7 px-2 text-xs text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" /> Remove
                </Button>
              )}
            </div>

            {selectedElement ? (
              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <Label className="text-[11px] text-slate-500">Element Label</Label>
                  <Input
                    value={selectedElement.label}
                    onChange={(e) =>
                      updateElement(selectedElement.id, { label: e.target.value })
                    }
                    className="h-8 text-xs"
                  />
                </div>

                {selectedElement.type !== 'qr' && (
                  <div className="space-y-1">
                    <Label className="text-[11px] text-slate-500">
                      Content / Placeholder
                    </Label>
                    <Textarea
                      rows={2}
                      value={selectedElement.content}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { content: e.target.value })
                      }
                      className="text-xs"
                    />
                    <div className="flex flex-wrap gap-1 pt-1">
                      {DYNAMIC_PLACEHOLDERS.map((ph) => (
                        <button
                          key={ph}
                          type="button"
                          onClick={() =>
                            updateElement(selectedElement.id, {
                              content: `${selectedElement.content}${selectedElement.content ? ' ' : ''}${ph}`,
                            })
                          }
                          className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] text-blue-700 hover:bg-blue-100 cursor-pointer"
                        >
                          {ph}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(selectedElement.type === 'logo' || selectedElement.type === 'signature') && (
                  <div>
                    <input
                      ref={elMediaInputRef}
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleElementMediaUpload(f);
                        e.target.value = '';
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingAsset}
                      onClick={() => elMediaInputRef.current?.click()}
                      className="h-8 w-full gap-1.5 text-xs"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      Upload {selectedElement.type === 'logo' ? 'Logo' : 'Signature'} PNG/JPG
                    </Button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[11px] text-slate-500">Font Family</Label>
                    <select
                      value={selectedElement.fontFamily}
                      onChange={(e) =>
                        updateElement(selectedElement.id, {
                          fontFamily: e.target.value as CertificateTemplateElement['fontFamily'],
                        })
                      }
                      className="mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs"
                    >
                      <option value="Helvetica">Sans (Helvetica)</option>
                      <option value="Times">Serif (Times)</option>
                      <option value="Courier">Monospace (Courier)</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">Font Size (pt)</Label>
                    <Input
                      type="number"
                      min={8}
                      max={64}
                      value={selectedElement.fontSize}
                      onChange={(e) =>
                        updateElement(selectedElement.id, {
                          fontSize: Number(e.target.value) || 12,
                        })
                      }
                      className="mt-1 h-8 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="text-[11px] text-slate-500">Weight</Label>
                    <select
                      value={selectedElement.fontWeight}
                      onChange={(e) =>
                        updateElement(selectedElement.id, {
                          fontWeight: e.target.value as 'normal' | 'bold',
                        })
                      }
                      className="mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs"
                    >
                      <option value="normal">Normal</option>
                      <option value="bold">Bold</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">Color</Label>
                    <Input
                      type="color"
                      value={selectedElement.color}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { color: e.target.value })
                      }
                      className="mt-1 h-8 p-1"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">Align</Label>
                    <div className="mt-1 flex h-8 rounded-md border border-slate-200 bg-white">
                      {(
                        [
                          ['left', AlignLeft],
                          ['center', AlignCenter],
                          ['right', AlignRight],
                        ] as const
                      ).map(([al, Icon]) => (
                        <button
                          key={al}
                          type="button"
                          onClick={() => updateElement(selectedElement.id, { align: al })}
                          className={`flex flex-1 items-center justify-center cursor-pointer ${
                            selectedElement.align === al
                              ? 'bg-[#e6f0ff] text-[#1a73e8]'
                              : 'text-slate-500'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[11px] text-slate-500">
                      X Position ({selectedElement.xPercent}%)
                    </Label>
                    <input
                      type="range"
                      min={0}
                      max={95}
                      value={selectedElement.xPercent}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { xPercent: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">
                      Y Position ({selectedElement.yPercent}%)
                    </Label>
                    <input
                      type="range"
                      min={0}
                      max={95}
                      value={selectedElement.yPercent}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { yPercent: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">
                      Width ({selectedElement.widthPercent}%)
                    </Label>
                    <input
                      type="range"
                      min={5}
                      max={95}
                      value={selectedElement.widthPercent}
                      onChange={(e) =>
                        updateElement(selectedElement.id, {
                          widthPercent: Number(e.target.value),
                        })
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">
                      Height ({selectedElement.heightPercent}%)
                    </Label>
                    <input
                      type="range"
                      min={4}
                      max={60}
                      value={selectedElement.heightPercent}
                      onChange={(e) =>
                        updateElement(selectedElement.id, {
                          heightPercent: Number(e.target.value),
                        })
                      }
                      className="w-full"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-[11px] text-slate-500">
                    Letter Spacing ({selectedElement.letterSpacing ?? 0}px)
                  </Label>
                  <input
                    type="range"
                    min={-1}
                    max={10}
                    step={0.5}
                    value={selectedElement.letterSpacing ?? 0}
                    onChange={(e) =>
                      updateElement(selectedElement.id, {
                        letterSpacing: Number(e.target.value),
                      })
                    }
                    className="w-full"
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Select an element on the canvas to edit.</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel} className="text-xs">
                Cancel
              </Button>
            )}
            <Button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmit()}
              className="gap-1.5 text-xs"
            >
              {saving ? (
                <>Saving…</>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  Save Certificate Template
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
