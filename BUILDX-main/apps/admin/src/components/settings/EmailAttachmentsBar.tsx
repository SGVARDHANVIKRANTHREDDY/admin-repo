'use client';

import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useBuildX } from '@/context/BuildXContext';
import {
  EMAIL_ATTACHMENT_MAX_COUNT,
  EMAIL_ATTACHMENT_MAX_TOTAL_BYTES,
  formatAttachmentSize,
  getAttachmentExtension,
  validateAttachmentMetadata,
} from '@/lib/analytics';
import type { EmailAttachmentMeta } from '@/types/buildx';

function AttachmentTypeIcon({ fileName }: { fileName: string }) {
  const ext = getAttachmentExtension(fileName);
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext)) {
    return <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[var(--bx-accent-soft-text)]" />;
  }
  if (['.zip', '.rar', '.7z', '.tar', '.gz'].includes(ext)) {
    return <FileArchive className="h-3.5 w-3.5 shrink-0 text-[var(--bx-accent-soft-text)]" />;
  }
  if (['.csv', '.xlsx', '.xls'].includes(ext)) {
    return <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-[var(--bx-accent-soft-text)]" />;
  }
  return <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--bx-accent-soft-text)]" />;
}

export function EmailAttachmentsBar({
  attachments,
  onChange,
  inputId,
  disabled = false,
}: {
  attachments: EmailAttachmentMeta[];
  onChange: React.Dispatch<React.SetStateAction<EmailAttachmentMeta[]>>;
  inputId: string;
  disabled?: boolean;
}) {
  const { showToast } = useBuildX();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const totalBytes = attachments.reduce((sum, item) => sum + item.sizeBytes, 0);

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    const picked = Array.from(fileList);
    if (picked.length === 0) return;
    setErrorMsg(null);

    if (attachments.length + picked.length > EMAIL_ATTACHMENT_MAX_COUNT) {
      const msg = `You can attach up to ${EMAIL_ATTACHMENT_MAX_COUNT} files per email.`;
      setErrorMsg(msg);
      showToast(msg, 'error');
      return;
    }

    let projectedBytes = totalBytes;
    for (const file of picked) {
      const check = validateAttachmentMetadata({
        fileName: file.name || 'attachment',
        sizeBytes: file.size,
      });
      if (!check.valid) {
        const msg = check.error ?? 'Invalid attachment.';
        setErrorMsg(msg);
        showToast(msg, 'error');
        return;
      }
      projectedBytes += file.size;
      if (projectedBytes > EMAIL_ATTACHMENT_MAX_TOTAL_BYTES) {
        const msg = 'Total attachment size cannot exceed 25 MB per email.';
        setErrorMsg(msg);
        showToast(msg, 'error');
        return;
      }
    }

    setUploading(true);
    try {
      const formData = new FormData();
      for (const file of picked) {
        formData.append('files', file);
      }
      const res = await fetch('/api/mail/attachments', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as {
        attachments?: EmailAttachmentMeta[];
        error?: string;
      };
      if (!res.ok || !data.attachments) {
        const msg = data.error ?? 'Failed to upload attachment.';
        setErrorMsg(msg);
        showToast(msg, 'error');
        return;
      }
      const uploaded = data.attachments;
      onChange((prev) => [...prev, ...uploaded]);
      showToast(
        uploaded.length === 1
          ? `Attached "${uploaded[0].fileName}".`
          : `Attached ${uploaded.length} files.`,
      );
    } catch {
      const msg = 'Network error uploading attachment.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemove = async (item: EmailAttachmentMeta) => {
    onChange((prev) => prev.filter((att) => att.id !== item.id));
    setErrorMsg(null);
    try {
      await fetch(`/api/mail/attachments/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      });
    } catch {
      // Non-blocking cleanup
    }
  };

  return (
    <div className="space-y-2.5">
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        multiple
        className="sr-only"
        aria-label="Attach files to email"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFilesSelected(e.target.files);
          }
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || uploading}
            onClick={() => fileInputRef.current?.click()}
            className="bx-accent-outline-btn h-8 gap-1.5 bg-white px-3 text-xs whitespace-nowrap"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Paperclip className="h-3.5 w-3.5" />
            )}
            <span>{uploading ? 'Attaching…' : 'Attach files'}</span>
          </Button>
          <span className="text-[11px] text-slate-500 tabular-nums">
            {attachments.length > 0
              ? `${attachments.length} file${attachments.length === 1 ? '' : 's'} attached (${formatAttachmentSize(totalBytes)} / 25 MB)`
              : 'Up to 10 files (10 MB each · 25 MB total)'}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {attachments.length > 0 && (
        <div
          aria-label="Attached files"
          className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
        >
          {attachments.map((att) => (
            <div
              key={att.id}
              className="inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            >
              <AttachmentTypeIcon fileName={att.fileName} />
              <span className="max-w-[180px] truncate font-medium text-slate-800" title={att.fileName}>
                {att.fileName}
              </span>
              <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums">
                ({formatAttachmentSize(att.sizeBytes)})
              </span>
              <button
                type="button"
                aria-label={`Remove ${att.fileName}`}
                disabled={disabled || uploading}
                onClick={() => void handleRemove(att)}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-rose-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function EmailAttachmentList({
  attachments,
  allowDownload = true,
}: {
  attachments?: EmailAttachmentMeta[];
  allowDownload?: boolean;
}) {
  if (!attachments || attachments.length === 0) return null;

  const totalBytes = attachments.reduce((sum, item) => sum + item.sizeBytes, 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Paperclip className="h-3.5 w-3.5 text-[var(--bx-accent)]" />
          <span>
            {attachments.length} Attachment{attachments.length === 1 ? '' : 's'}
          </span>
        </p>
        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
          {formatAttachmentSize(totalBytes)}
        </span>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-2">
        {attachments.map((att) => (
          <div
            key={att.id}
            className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <AttachmentTypeIcon fileName={att.fileName} />
            <div className="min-w-0">
              <p className="max-w-[200px] truncate font-medium text-slate-900" title={att.fileName}>
                {att.fileName}
              </p>
              <p className="font-mono text-[10px] text-slate-500 tabular-nums">
                {formatAttachmentSize(att.sizeBytes)}
              </p>
            </div>
            {allowDownload && (
              <a
                href={`/api/mail/attachments/${encodeURIComponent(att.id)}`}
                download={att.fileName}
                aria-label={`Download ${att.fileName}`}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-[var(--bx-accent-border)] hover:bg-[var(--bx-accent-soft)] hover:text-[var(--bx-accent-soft-text)]"
              >
                <Download className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
