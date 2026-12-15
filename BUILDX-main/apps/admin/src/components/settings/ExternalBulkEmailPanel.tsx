'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  FileUp,
  Mail,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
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
import {
  EmailAttachmentList,
  EmailAttachmentsBar,
} from '@/components/settings/EmailAttachmentsBar';
import { SpreadsheetPersonalizedMailPanel } from '@/components/settings/SpreadsheetPersonalizedMailPanel';
import { useBuildX } from '@/context/BuildXContext';
import {
  type BulkEmailRecipient,
  formatFormalEmailForRecipient,
  validateBulkEmailInput,
} from '@/lib/analytics';
import type { EmailAttachmentMeta, EmailCampaignLog } from '@/types/buildx';

interface UploadedFileSummary {
  fileName: string;
  fileSize: number;
  detectedFormat: string;
  extractedCount: number;
}

interface ExtractedRecipientRow {
  email: string;
  name: string;
  source: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ExternalBulkEmailPanel({
  senderName,
  senderEmail,
  smtpHost,
  subject: controlledSubject,
  body: controlledBody,
  onSubjectChange,
  onBodyChange,
  appliedTemplateTitle,
  onDismissTemplate,
}: {
  senderName: string;
  senderEmail: string;
  smtpHost: string;
  subject?: string;
  body?: string;
  onSubjectChange?: (value: string) => void;
  onBodyChange?: (value: string) => void;
  appliedTemplateTitle?: string | null;
  onDismissTemplate?: () => void;
}) {
  const { state, sendBulkEmail, showToast } = useBuildX();
  const [importMode, setImportMode] = useState<'spreadsheet' | 'extractor'>('spreadsheet');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileSummary[]>([]);
  const [extractedRecipients, setExtractedRecipients] = useState<ExtractedRecipientRow[]>([]);
  const [recipientQuery, setRecipientQuery] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const [localSubject, setLocalSubject] = useState('');
  const [localBody, setLocalBody] = useState('');
  const subject = controlledSubject ?? localSubject;
  const body = controlledBody ?? localBody;
  const setSubject = onSubjectChange ?? setLocalSubject;
  const setBody = onBodyChange ?? setLocalBody;
  const [attachments, setAttachments] = useState<EmailAttachmentMeta[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [inspectedEmail, setInspectedEmail] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [inspectedLog, setInspectedLog] = useState<EmailCampaignLog | null>(null);

  const platformName = state.settings.general.platformName;

  const filteredRecipients = useMemo(() => {
    const q = recipientQuery.trim().toLowerCase();
    if (!q) return extractedRecipients;
    return extractedRecipients.filter(
      (r) =>
        r.email.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.source.toLowerCase().includes(q),
    );
  }, [extractedRecipients, recipientQuery]);

  const dispatchRecipients = useMemo<BulkEmailRecipient[]>(
    () =>
      extractedRecipients.map((r) => ({
        name: r.name || r.email.split('@')[0] || r.email,
        email: r.email,
        role: 'Custom',
      })),
    [extractedRecipients],
  );

  const previewRecipient = useMemo<BulkEmailRecipient>(() => {
    const chosen =
      dispatchRecipients.find((r) => r.email === inspectedEmail) ?? dispatchRecipients[0];
    if (chosen) return chosen;
    return {
      name: 'recipient@domain.com',
      email: 'recipient@domain.com',
      role: 'Custom',
    };
  }, [dispatchRecipients, inspectedEmail]);

  const audienceSummary = useMemo(() => {
    if (uploadedFiles.length === 0) {
      return `External File (${extractedRecipients.length} extracted)`;
    }
    const fileNames = uploadedFiles.map((f) => f.fileName).join(', ');
    return `Uploaded file (${fileNames}) · ${extractedRecipients.length} extracted`;
  }, [uploadedFiles, extractedRecipients.length]);

  const processSelectedFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setExtracting(true);
    setUploadNotice(null);
    setErrors((prev) => ({ ...prev, recipients: '' }));

    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append('files', file);
      }

      const res = await fetch('/api/email/extract-recipients', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as {
        error?: string;
        files?: UploadedFileSummary[];
        emails?: ExtractedRecipientRow[];
        totalExtracted?: number;
      };

      if (!res.ok) {
        const msg = data.error ?? 'Failed to retrieve email addresses from the uploaded file.';
        setUploadNotice(msg);
        showToast(msg, 'error');
        return;
      }

      const incomingFiles = data.files ?? [];
      const incomingEmails = data.emails ?? [];

      setUploadedFiles((prev) => [...prev, ...incomingFiles]);
      setExtractedRecipients((prev) => {
        const seen = new Set(prev.map((item) => item.email.toLowerCase()));
        const merged = [...prev];
        for (const row of incomingEmails) {
          const key = row.email.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(row);
          }
        }
        return merged;
      });

      if (incomingEmails.length === 0) {
        const zeroMsg = `No email addresses were found in ${incomingFiles
          .map((f) => f.fileName)
          .join(', ')}.`;
        setUploadNotice(zeroMsg);
        showToast(zeroMsg, 'warning');
      } else {
        setInspectedEmail((cur) => cur ?? incomingEmails[0].email);
        showToast(
          `Retrieved ${incomingEmails.length} email address(es) from ${incomingFiles
            .map((f) => f.fileName)
            .join(', ')}.`,
        );
      }
    } catch {
      const msg = 'Unable to upload and scan file right now.';
      setUploadNotice(msg);
      showToast(msg, 'error');
    } finally {
      setExtracting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveRecipient = (emailToRemove: string) => {
    setExtractedRecipients((prev) =>
      prev.filter((item) => item.email.toLowerCase() !== emailToRemove.toLowerCase()),
    );
  };

  const handleClearUploaded = () => {
    setUploadedFiles([]);
    setExtractedRecipients([]);
    setRecipientQuery('');
    setInspectedEmail(null);
    setUploadNotice(null);
    setErrors({});
  };

  const handleRequestSend = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateBulkEmailInput({
      subject,
      body,
      recipientCount: dispatchRecipients.length,
    });
    if (!validation.valid) {
      setErrors({
        ...validation.errors,
        recipients: validation.errors.recipients
          ? 'Upload a file containing at least one valid email address before sending.'
          : '',
      });
      return;
    }
    setErrors({});
    setConfirmOpen(true);
  };

  const handleConfirmSend = async () => {
    setSending(true);
    const ok = await sendBulkEmail({
      subject,
      body,
      audienceSummary,
      recipients: dispatchRecipients,
      attachments,
    });
    setSending(false);
    if (ok) {
      setConfirmOpen(false);
      setSubject('');
      setBody('');
      setAttachments([]);
      onDismissTemplate?.();
      handleClearUploaded();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
        <div>
          <p className="text-xs font-semibold text-slate-900">External Recipient Source Mode</p>
          <p className="text-[11px] text-slate-500">
            Use structured Excel/CSV Column Mapping for personalized placeholders, or quick Any-File Email Extraction.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setImportMode('spreadsheet')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              importMode === 'spreadsheet'
                ? 'bg-[var(--bx-accent)] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Excel / CSV Column Mapping &amp; Personalization
          </button>
          <button
            type="button"
            onClick={() => setImportMode('extractor')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              importMode === 'extractor'
                ? 'bg-[var(--bx-accent)] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Quick Any-File Email Extractor
          </button>
        </div>
      </div>

      {importMode === 'spreadsheet' ? (
        <SpreadsheetPersonalizedMailPanel
          senderName={senderName}
          senderEmail={senderEmail}
          smtpHost={smtpHost}
          initialSubject={subject}
          initialBody={body}
        />
      ) : (
        <>
      <Card id="external-bulk-mail" className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <FileUp className="h-4 w-4 text-[var(--bx-accent)]" />
            External Bulk Mail
          </CardTitle>
          <CardDescription className="text-xs">
            Upload any file (Word .docx/.doc, PowerPoint .pptx/.ppt, PDF, Excel, CSV, TXT, HTML, or
            any document). BuildX scans the uploaded file, retrieves only the email addresses inside
            it, and sends your message solely to those recipients.
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleRequestSend} noValidate>
          <CardContent className="space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Label htmlFor="external-file-upload" className="text-xs font-medium text-slate-700">
                    Upload recipient file (any file format accepted)
                  </Label>
                  <p className="text-[11px] text-slate-500">
                    Only email addresses retrieved from your uploaded file will be added as recipients.
                  </p>
                </div>
                {uploadedFiles.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleClearUploaded}
                    className="gap-1.5 text-xs text-slate-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear file &amp; recipients
                  </Button>
                )}
              </div>

              <input
                ref={fileInputRef}
                id="external-file-upload"
                type="file"
                multiple
                className="sr-only"
                aria-label="Upload any file to retrieve email addresses"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    void processSelectedFiles(e.target.files);
                  }
                }}
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                    void processSelectedFiles(e.dataTransfer.files);
                  }
                }}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-7 text-center transition-colors ${
                  isDragging
                    ? 'border-[var(--bx-accent)] bg-[var(--bx-accent-soft)]'
                    : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                }`}
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--bx-accent-border)] bg-[var(--bx-accent-soft)] text-[var(--bx-accent-soft-text)]">
                  <Upload className="h-5 w-5" />
                </span>
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  {extracting
                    ? 'Scanning uploaded file for email addresses…'
                    : 'Drop any document here or choose a file'}
                </p>
                <p className="mt-1 max-w-lg text-xs text-slate-500">
                  Supports Word (.docx, .doc), PowerPoint (.pptx, .ppt), PDF, Excel (.xlsx, .xls),
                  CSV, TXT, JSON, HTML, XML, archives, and any custom file format up to 25 MB.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    disabled={extracting}
                    onClick={() => fileInputRef.current?.click()}
                    className="gap-1.5 text-xs"
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    {uploadedFiles.length > 0 ? 'Upload another file' : 'Upload file'}
                  </Button>
                </div>
              </div>

              {uploadNotice && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>{uploadNotice}</span>
                </div>
              )}

              {uploadedFiles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {uploadedFiles.map((f, idx) => (
                    <div
                      key={`${f.fileName}-${idx}`}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    >
                      <FileText className="h-3.5 w-3.5 text-[var(--bx-accent-soft-text)]" />
                      <span className="font-medium text-slate-900">{f.fileName}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">{f.detectedFormat}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500 tabular-nums">{formatFileSize(f.fileSize)}</span>
                      <span className="rounded bg-[var(--bx-accent-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--bx-accent-soft-text)] tabular-nums">
                        {f.extractedCount} emails
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[var(--bx-accent)]" />
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Retrieved email recipients ({extractedRecipients.length})
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Recipients sourced strictly from uploaded file(s). Directory accounts are
                      excluded.
                    </p>
                  </div>
                </div>
                {extractedRecipients.length > 0 && (
                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <Input
                      type="text"
                      value={recipientQuery}
                      onChange={(e) => setRecipientQuery(e.target.value)}
                      placeholder="Filter retrieved emails…"
                      aria-label="Filter retrieved emails"
                      className="h-8 bg-white pl-8 text-xs"
                    />
                  </div>
                )}
              </div>

              {extractedRecipients.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-500">
                  No external email recipients loaded yet. Upload any document above to extract its
                  email addresses.
                </div>
              ) : (
                <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                  <Table className="text-xs">
                    <TableHeader>
                      <TableRow className="bg-slate-50/80 text-xs font-semibold text-slate-600 hover:bg-slate-50/80">
                        <TableHead className="px-3">Email address</TableHead>
                        <TableHead className="px-3">Label</TableHead>
                        <TableHead className="px-3">Source file</TableHead>
                        <TableHead className="px-3 text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRecipients.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="py-5 text-center text-xs text-slate-500">
                            No extracted emails match &ldquo;{recipientQuery}&rdquo;.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredRecipients.map((r) => {
                          const isSelected = previewRecipient.email === r.email;
                          return (
                            <TableRow
                              key={r.email.toLowerCase()}
                              onClick={() => setInspectedEmail(r.email)}
                              className={`cursor-pointer ${
                                isSelected ? 'bg-[var(--bx-accent-soft)]' : 'hover:bg-slate-50'
                              }`}
                            >
                              <TableCell className="px-3 py-2 font-mono text-xs font-medium text-slate-900">
                                {r.email}
                              </TableCell>
                              <TableCell className="px-3 py-2 text-slate-600">{r.name}</TableCell>
                              <TableCell className="px-3 py-2 text-slate-500">{r.source}</TableCell>
                              <TableCell className="px-3 py-2 text-right">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Remove ${r.email}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRemoveRecipient(r.email);
                                  }}
                                  className="text-slate-400 hover:text-rose-600"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}

              {errors.recipients && (
                <p className="text-xs text-rose-600">{errors.recipients}</p>
              )}
            </div>

            <div className="space-y-4">
              {appliedTemplateTitle && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--bx-accent-border)] bg-[var(--bx-surface-tint)] px-3 py-2 text-xs">
                  <span className="text-slate-700">
                    Loaded from template:{' '}
                    <strong className="font-semibold text-[var(--bx-accent-soft-text)]">
                      {appliedTemplateTitle}
                    </strong>
                  </span>
                  {onDismissTemplate && (
                    <button
                      type="button"
                      aria-label="Dismiss loaded template notice"
                      onClick={onDismissTemplate}
                      className="rounded p-0.5 text-slate-500 hover:bg-white hover:text-slate-800 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="external-bulk-subject" className="text-xs">
                  Email subject
                </Label>
                <Input
                  id="external-bulk-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    if (errors.subject) setErrors((prev) => ({ ...prev, subject: '' }));
                  }}
                  placeholder="e.g. Invitation to BuildX Annual Industry Showcase"
                  aria-invalid={Boolean(errors.subject)}
                />
                {errors.subject && <p className="text-xs text-rose-600">{errors.subject}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="external-bulk-body" className="text-xs">
                  Message content
                </Label>
                <Textarea
                  id="external-bulk-body"
                  rows={5}
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    if (errors.body) setErrors((prev) => ({ ...prev, body: '' }));
                  }}
                  placeholder="Write the message to send to all email addresses retrieved from the uploaded file..."
                  aria-invalid={Boolean(errors.body)}
                />
                {errors.body && <p className="text-xs text-rose-600">{errors.body}</p>}
              </div>

              <EmailAttachmentsBar
                attachments={attachments}
                onChange={setAttachments}
                inputId="external-attachments-input"
                disabled={sending || extracting}
              />

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Outgoing Message Preview
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Previewing dispatch to{' '}
                      <span className="font-mono text-slate-700">{previewRecipient.email}</span>
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600">
                    <Mail className="h-3 w-3" />
                    {extractedRecipients.length} extracted recipient(s)
                  </span>
                </div>
                <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3.5 font-sans text-xs leading-relaxed text-slate-800">
                  {formatFormalEmailForRecipient(previewRecipient, {
                    subject,
                    body,
                    senderName,
                    platformName,
                  })}
                </pre>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex-wrap justify-between gap-2 pt-2">
            <p className="text-xs text-slate-500">
              From{' '}
              <span className="font-medium text-slate-700">
                {senderName} &lt;{senderEmail}&gt;
              </span>{' '}
              via <span className="font-mono text-slate-700">{smtpHost}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSubject('');
                  setBody('');
                  setAttachments([]);
                  onDismissTemplate?.();
                  setErrors({});
                }}
                className="bg-white text-xs"
              >
                Clear message
              </Button>
              <Button type="submit" disabled={sending || extracting} className="gap-1.5 text-xs">
                <Send className="h-3.5 w-3.5" />
                Send external bulk mail
                {extractedRecipients.length > 0 ? ` (${extractedRecipients.length})` : ''}
              </Button>
            </div>
          </CardFooter>
        </form>
      </Card>

      <Card className="overflow-hidden py-0 shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Recent External &amp; Direct Campaigns
            </h2>
            <p className="text-xs text-slate-500">
              Logged dispatches sent through {smtpHost}.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {state.emailLogs.length} campaigns
          </span>
        </div>
        <Table className="text-xs">
          <TableHeader>
            <TableRow className="bg-slate-50/70 text-xs font-semibold text-slate-600 hover:bg-slate-50/70">
              <TableHead className="px-4">Subject</TableHead>
              <TableHead className="px-4">Source / Audience</TableHead>
              <TableHead className="px-4">Recipients</TableHead>
              <TableHead className="px-4">Sent</TableHead>
              <TableHead className="px-4">Status</TableHead>
              <TableHead className="px-4 text-right">Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.emailLogs.slice(0, 8).map((log) => (
              <TableRow key={log.id}>
                <TableCell className="px-4 py-3 font-medium text-slate-900">
                  {log.subject}
                </TableCell>
                <TableCell className="px-4 py-3 text-slate-600">{log.audienceSummary}</TableCell>
                <TableCell className="px-4 py-3 font-medium text-slate-900 tabular-nums">
                  {log.recipientCount}
                </TableCell>
                <TableCell className="px-4 py-3 font-mono text-slate-500 tabular-nums">
                  {log.sentAt}
                </TableCell>
                <TableCell className="px-4 py-3">
                  <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    {log.status}
                  </span>
                </TableCell>
                <TableCell className="px-4 py-3 text-right">
                  {log.rolePreviews && log.rolePreviews.length > 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setInspectedLog(log)}
                      className="gap-1 text-xs text-[var(--bx-accent-soft-text)]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Button>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Confirm external bulk mail dispatch</DialogTitle>
            <DialogDescription>
              This message will be dispatched only to the {extractedRecipients.length} email
              address(es) extracted from your uploaded file(s).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div>
                <span className="font-medium text-slate-500">Recipients: </span>
                <span className="font-semibold text-slate-900">
                  {extractedRecipients.length} extracted from file
                </span>
              </div>
              <div>
                <span className="font-medium text-slate-500">Subject: </span>
                <span className="font-medium text-slate-900">{subject.trim()}</span>
              </div>
              <div>
                <span className="font-medium text-slate-500">Sender: </span>
                <span className="font-mono text-slate-700">{senderEmail}</span>
              </div>
              <div className="pt-1">
                <span className="font-medium text-slate-500">Sample addresses: </span>
                <span className="font-mono text-slate-700">
                  {extractedRecipients
                    .slice(0, 5)
                    .map((r) => r.email)
                    .join(', ')}
                  {extractedRecipients.length > 5
                    ? ` +${extractedRecipients.length - 5} more`
                    : ''}
                </span>
              </div>
            </div>

            <EmailAttachmentList attachments={attachments} allowDownload={false} />

            <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 font-sans text-xs leading-relaxed text-slate-800">
              {formatFormalEmailForRecipient(previewRecipient, {
                subject,
                body,
                senderName,
                platformName,
              })}
            </pre>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={sending} onClick={handleConfirmSend} className="gap-1.5">
              <Send className="h-3.5 w-3.5" />
              {sending ? 'Sending…' : 'Confirm & send'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(inspectedLog)} onOpenChange={(open) => !open && setInspectedLog(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{inspectedLog?.subject}</DialogTitle>
            <DialogDescription>
              Dispatched to {inspectedLog?.recipientCount} recipient(s) on {inspectedLog?.sentAt}.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
            <EmailAttachmentList attachments={inspectedLog?.attachments} />
            {inspectedLog?.rolePreviews?.map((rp) => (
              <div
                key={`${rp.role}-${rp.recipientEmail}`}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <p className="text-xs font-semibold text-slate-900">
                  Sample dispatch{' '}
                  <span className="font-mono text-[11px] font-normal text-slate-500">
                    ({rp.recipientEmail})
                  </span>
                </p>
                <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 font-sans text-xs leading-relaxed text-slate-800">
                  {rp.formattedEmail}
                </pre>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setInspectedLog(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
        </>
      )}
    </div>
  );
}
