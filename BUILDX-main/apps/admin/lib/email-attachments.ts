import 'server-only';

import crypto from 'node:crypto';
import {
  EMAIL_ATTACHMENT_MAX_COUNT,
  EMAIL_ATTACHMENT_MAX_FILE_BYTES,
  EMAIL_ATTACHMENT_MAX_TOTAL_BYTES,
  sanitizeAttachmentFileName,
  validateAttachmentMetadata,
} from '@/lib/analytics';
import {
  deleteSupabaseStoredFile,
  downloadSupabaseStoredFilePayload,
  readSupabaseStoredFileMeta,
  SUPABASE_MEDIA_BUCKET,
  SUPABASE_PRIVATE_BUCKET,
  uploadObjectToSupabaseStorage,
} from '@/lib/supabase/storage';
import type { EmailAttachmentMeta } from '@/types/buildx';

const SAFE_ATTACHMENT_ID_REGEX = /^[a-zA-Z0-9_-]{6,80}$/;

export function isValidAttachmentId(id: string): boolean {
  return SAFE_ATTACHMENT_ID_REGEX.test(id);
}

export interface StoredAttachmentPayload {
  meta: EmailAttachmentMeta;
  buffer: Buffer;
}

export async function saveUploadedAttachmentOnServer(input: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  entityId?: string;
  uploadedById?: string;
}): Promise<EmailAttachmentMeta> {
  const cleanName = sanitizeAttachmentFileName(input.fileName);
  const check = validateAttachmentMetadata({
    fileName: cleanName,
    sizeBytes: input.buffer.byteLength,
  });
  if (!check.valid) {
    throw new Error(check.error ?? 'Invalid email attachment.');
  }

  const id = `att-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const mimeType = input.mimeType?.trim() || 'application/octet-stream';

  return uploadObjectToSupabaseStorage({
    id,
    bucket: SUPABASE_PRIVATE_BUCKET,
    assetKind: 'attachment',
    fileName: cleanName,
    mimeType,
    buffer: input.buffer,
    visibility: 'private',
    entityId: input.entityId,
    uploadedById: input.uploadedById,
  });
}

export async function readStoredAttachmentMeta(
  id: string,
): Promise<EmailAttachmentMeta | null> {
  if (!isValidAttachmentId(id)) return null;
  const found = await readSupabaseStoredFileMeta(id);
  if (!found) return null;
  return {
    id: found.id,
    fileName: found.fileName,
    mimeType: found.mimeType,
    sizeBytes: found.sizeBytes,
  };
}

export async function readStoredAttachmentPayload(
  id: string,
): Promise<StoredAttachmentPayload | null> {
  if (!isValidAttachmentId(id)) return null;
  return downloadSupabaseStoredFilePayload(id, {
    allowedBuckets: [SUPABASE_PRIVATE_BUCKET],
    allowedAssetKinds: ['attachment', 'cert_pdf'],
  });
}

export async function resolveVerifiedAttachmentsOnServer(
  requested: EmailAttachmentMeta[] | undefined,
): Promise<{
  attachments: EmailAttachmentMeta[];
  error?: string;
}> {
  if (!Array.isArray(requested) || requested.length === 0) {
    return { attachments: [] };
  }
  if (requested.length > EMAIL_ATTACHMENT_MAX_COUNT) {
    return {
      attachments: [],
      error: `Attach at most ${EMAIL_ATTACHMENT_MAX_COUNT} files per email.`,
    };
  }

  const seen = new Set<string>();
  const verified: EmailAttachmentMeta[] = [];
  let totalBytes = 0;

  for (const item of requested) {
    if (!item || typeof item.id !== 'string' || !isValidAttachmentId(item.id)) {
      return { attachments: [], error: 'Invalid attachment reference.' };
    }
    if (seen.has(item.id)) continue;
    seen.add(item.id);

    const meta = await readStoredAttachmentMeta(item.id);
    if (!meta) {
      return {
        attachments: [],
        error: 'One or more attached files could not be found on the server.',
      };
    }
    if (meta.sizeBytes > EMAIL_ATTACHMENT_MAX_FILE_BYTES) {
      return {
        attachments: [],
        error: `Attachment "${meta.fileName}" exceeds the 10 MB per-file limit.`,
      };
    }
    totalBytes += meta.sizeBytes;
    if (totalBytes > EMAIL_ATTACHMENT_MAX_TOTAL_BYTES) {
      return {
        attachments: [],
        error: 'Total email attachment size exceeds the 25 MB limit.',
      };
    }
    verified.push(meta);
  }

  return { attachments: verified };
}

export async function loadAttachmentPayloadsForRelay(
  attachments: EmailAttachmentMeta[] | undefined,
): Promise<{ filename: string; content: Buffer; contentType: string }[]> {
  if (!attachments || attachments.length === 0) return [];
  const results: { filename: string; content: Buffer; contentType: string }[] = [];
  for (const att of attachments) {
    const payload = await readStoredAttachmentPayload(att.id);
    if (payload) {
      results.push({
        filename: payload.meta.fileName,
        content: payload.buffer,
        contentType: payload.meta.mimeType,
      });
    }
  }
  return results;
}

export async function deleteStoredAttachmentIfUnused(id: string): Promise<boolean> {
  if (!isValidAttachmentId(id)) return false;
  return deleteSupabaseStoredFile(id);
}

const MAX_MEDIA_ASSET_BYTES = 12 * 1024 * 1024;
const ALLOWED_MEDIA_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  pdf: 'application/pdf',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

export async function savePrivateMediaAsset(input: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  allowPdf?: boolean;
  allowPptx?: boolean;
  assetKind?: 'org_banner' | 'event_poster' | 'cert_background' | 'media_asset';
  entityId?: string;
  uploadedById?: string;
}): Promise<EmailAttachmentMeta> {
  const cleanName = sanitizeAttachmentFileName(input.fileName);
  const ext = cleanName.split('.').pop()?.toLowerCase() ?? '';
  if (!ALLOWED_MEDIA_MIME[ext]) {
    throw new Error('Only PNG, JPG, JPEG, WEBP, PDF, or PPTX files are permitted.');
  }
  if (ext === 'pdf' && !input.allowPdf) {
    throw new Error('Only PNG, JPG, JPEG, or WEBP image files are permitted.');
  }
  if (ext === 'pptx' && !input.allowPptx) {
    throw new Error('PPTX uploads are not enabled for this asset endpoint.');
  }
  if (input.buffer.byteLength <= 0 || input.buffer.byteLength > MAX_MEDIA_ASSET_BYTES) {
    throw new Error('File must be between 1 byte and 12 MB.');
  }

  if (ext === 'png') {
    const isPng = input.buffer.length >= 8 && input.buffer.readUInt32BE(0) === 0x89504e47;
    if (!isPng) throw new Error('Uploaded file is not a valid PNG image.');
  } else if (ext === 'jpg' || ext === 'jpeg') {
    const isJpg = input.buffer.length >= 3 && input.buffer[0] === 0xff && input.buffer[1] === 0xd8;
    if (!isJpg) throw new Error('Uploaded file is not a valid JPEG image.');
  } else if (ext === 'pdf') {
    const isPdf = input.buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    if (!isPdf) throw new Error('Uploaded file is not a valid PDF document.');
  } else if (ext === 'pptx') {
    const isZip = input.buffer.length >= 4 && input.buffer.readUInt32LE(0) === 0x04034b50;
    if (!isZip) throw new Error('Uploaded file is not a valid PowerPoint (.pptx) archive.');
  }

  const id = `med-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const isCertAsset = Boolean(
    input.allowPdf || input.allowPptx || input.assetKind === 'cert_background',
  );

  return uploadObjectToSupabaseStorage({
    id,
    bucket: isCertAsset ? SUPABASE_PRIVATE_BUCKET : SUPABASE_MEDIA_BUCKET,
    assetKind: input.assetKind ?? (isCertAsset ? 'cert_background' : 'media_asset'),
    fileName: cleanName,
    mimeType: ALLOWED_MEDIA_MIME[ext],
    buffer: input.buffer,
    visibility: isCertAsset ? 'private' : 'public',
    entityId: input.entityId,
    uploadedById: input.uploadedById,
  });
}

export async function readPrivateMediaAsset(
  id: string,
  options?: {
    allowedBuckets?: Array<'buildx-media' | 'buildx-private'>;
    allowedAssetKinds?: Array<'org_banner' | 'event_poster' | 'cert_background' | 'media_asset'>;
  },
): Promise<StoredAttachmentPayload | null> {
  if (!isValidAttachmentId(id)) return null;
  return downloadSupabaseStoredFilePayload(id, options);
}
