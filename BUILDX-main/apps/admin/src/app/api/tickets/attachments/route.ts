import { NextRequest, NextResponse } from 'next/server';
import {
  EMAIL_ATTACHMENT_MAX_COUNT,
  EMAIL_ATTACHMENT_MAX_FILE_BYTES,
  EMAIL_ATTACHMENT_MAX_TOTAL_BYTES,
  validateAttachmentMetadata,
} from '@/lib/analytics';
import { requireAuth } from '@/lib/api-guard';
import {
  deleteStoredAttachmentIfUnused,
  saveUploadedAttachmentOnServer,
} from '@/lib/email-attachments';
import type { EmailAttachmentMeta } from '@/types/buildx';

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  const savedIds: string[] = [];

  try {
    const formData = await req.formData();
    const entries = formData.getAll('files');
    const files = entries.filter((entry): entry is File => entry instanceof File);

    if (files.length === 0) {
      return NextResponse.json(
        { error: 'Choose one or more files to attach.' },
        { status: 400 },
      );
    }
    if (files.length > EMAIL_ATTACHMENT_MAX_COUNT) {
      return NextResponse.json(
        { error: `Attach at most ${EMAIL_ATTACHMENT_MAX_COUNT} files at a time.` },
        { status: 400 },
      );
    }

    let totalBytes = 0;
    for (const file of files) {
      const check = validateAttachmentMetadata({
        fileName: file.name || 'attachment',
        sizeBytes: file.size,
      });
      if (!check.valid) {
        return NextResponse.json(
          { error: check.error ?? 'Invalid ticket attachment.' },
          { status: 400 },
        );
      }
      if (file.size > EMAIL_ATTACHMENT_MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: `File "${file.name}" exceeds the 10 MB per-file limit.` },
          { status: 400 },
        );
      }
      totalBytes += file.size;
      if (totalBytes > EMAIL_ATTACHMENT_MAX_TOTAL_BYTES) {
        return NextResponse.json(
          { error: 'Total attachments exceed the 25 MB limit.' },
          { status: 400 },
        );
      }
    }

    const attachments: EmailAttachmentMeta[] = [];
    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const meta = await saveUploadedAttachmentOnServer({
        fileName: file.name || 'attachment',
        mimeType: file.type || 'application/octet-stream',
        buffer,
        uploadedById: auth.user.id,
      });
      savedIds.push(meta.id);
      attachments.push(meta);
    }

    return NextResponse.json({ attachments }, { status: 201 });
  } catch (err) {
    await Promise.all(savedIds.map((id) => deleteStoredAttachmentIfUnused(id)));
    const message =
      err instanceof Error ? err.message : 'Unable to upload ticket attachment.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

