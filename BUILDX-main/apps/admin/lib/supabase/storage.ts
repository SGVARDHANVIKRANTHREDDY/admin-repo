import 'server-only';

import crypto from 'node:crypto';
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server';
import { hasSupabaseAdminEnv } from '@/lib/supabase/env';
import type { EmailAttachmentMeta } from '@/types/buildx';
import type { Json } from '@buildx/db/types';

export const SUPABASE_MEDIA_BUCKET = 'buildx-media';
export const SUPABASE_PRIVATE_BUCKET = 'buildx-private';

export type StoredAssetKind =
  | 'attachment'
  | 'org_banner'
  | 'event_poster'
  | 'cert_background'
  | 'cert_pdf'
  | 'media_asset';

export interface SupabaseStoredFileInfo extends EmailAttachmentMeta {
  bucket: string;
  objectPath: string;
  assetKind: StoredAssetKind;
  visibility: 'public' | 'private';
  uploadedById: string | null;
}

export async function uploadObjectToSupabaseStorage(input: {
  id: string;
  bucket: typeof SUPABASE_MEDIA_BUCKET | typeof SUPABASE_PRIVATE_BUCKET;
  assetKind: StoredAssetKind;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  visibility?: 'public' | 'private';
  entityId?: string;
  uploadedById?: string;
}): Promise<EmailAttachmentMeta> {
  const client = hasSupabaseAdminEnv()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectPath = `${input.assetKind}/${input.id}-${safeName}`;
  const sha256 = crypto.createHash('sha256').update(input.buffer).digest('hex');

  const { error: uploadError } = await client.storage
    .from(input.bucket)
    .upload(objectPath, input.buffer, {
      contentType: input.mimeType,
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Supabase Storage upload failed: ${uploadError.message}`);
  }

  const { error: metaError } = await client.from('buildx_media_assets').upsert({
    id: input.id,
    asset_type: input.assetKind,
    provider: 'supabase',
    storage_bucket: input.bucket,
    object_key: objectPath,
    original_filename: input.fileName,
    mime_type: input.mimeType,
    file_size_bytes: input.buffer.byteLength,
    visibility: input.visibility ?? 'private',
    owner_id: input.uploadedById ?? null,
    related_record_id: input.entityId ?? null,
    processing_status: 'ready',
    metadata: { sha256 } as unknown as NonNullable<Json>,
  });

  if (metaError) {
    await client.storage.from(input.bucket).remove([objectPath]).catch(() => undefined);
    throw new Error(`Failed to persist buildx_media_assets metadata: ${metaError.message}`);
  }

  return {
    id: input.id,
    fileName: input.fileName,
    mimeType: input.mimeType,
    sizeBytes: input.buffer.byteLength,
  };
}

export async function readSupabaseStoredFileMeta(
  id: string,
): Promise<SupabaseStoredFileInfo | null> {
  const client = hasSupabaseAdminEnv()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  const { data } = await client
    .from('buildx_media_assets')
    .select(
      'id, storage_bucket, object_key, asset_type, visibility, owner_id, original_filename, mime_type, file_size_bytes',
    )
    .eq('id', id)
    .maybeSingle();

  if (!data || !data.object_key) return null;
  return {
    id: data.id,
    bucket: data.storage_bucket ?? SUPABASE_PRIVATE_BUCKET,
    objectPath: data.object_key,
    assetKind: data.asset_type as StoredAssetKind,
    visibility: data.visibility === 'public' ? 'public' : 'private',
    uploadedById: data.owner_id ?? null,
    fileName: data.original_filename ?? 'file',
    mimeType: data.mime_type ?? 'application/octet-stream',
    sizeBytes: data.file_size_bytes ?? 0,
  };
}

export async function downloadSupabaseStoredFilePayload(
  id: string,
  options?: { allowedBuckets?: string[]; allowedAssetKinds?: StoredAssetKind[] },
): Promise<{ meta: EmailAttachmentMeta; buffer: Buffer } | null> {
  const info = await readSupabaseStoredFileMeta(id);
  if (!info) return null;
  if (options?.allowedBuckets && !options.allowedBuckets.includes(info.bucket)) {
    return null;
  }
  if (options?.allowedAssetKinds && !options.allowedAssetKinds.includes(info.assetKind)) {
    return null;
  }

  const client = hasSupabaseAdminEnv()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  const { data, error } = await client.storage.from(info.bucket).download(info.objectPath);

  if (error || !data) {
    return null;
  }

  const arrayBuf = await data.arrayBuffer();
  return {
    meta: {
      id: info.id,
      fileName: info.fileName,
      mimeType: info.mimeType,
      sizeBytes: arrayBuf.byteLength || info.sizeBytes,
    },
    buffer: Buffer.from(arrayBuf),
  };
}

export async function createSignedSupabaseFileUrl(
  id: string,
  expiresInSeconds = 120,
): Promise<string | null> {
  const info = await readSupabaseStoredFileMeta(id);
  if (!info) return null;
  const client = hasSupabaseAdminEnv()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  const { data } = await client.storage
    .from(info.bucket)
    .createSignedUrl(info.objectPath, expiresInSeconds);
  return data?.signedUrl ?? null;
}

export async function deleteSupabaseStoredFile(id: string): Promise<boolean> {
  const info = await readSupabaseStoredFileMeta(id);
  if (!info) return false;
  const client = hasSupabaseAdminEnv()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  await client.storage.from(info.bucket).remove([info.objectPath]);
  await client.from('buildx_media_assets').delete().eq('id', id);
  return true;
}
