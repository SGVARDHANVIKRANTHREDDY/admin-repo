import { NextRequest, NextResponse } from 'next/server';
import {
  type BulkEmailRecipient,
  validateBulkEmailInput,
} from '@/lib/analytics';
import { guardMutation } from '@/lib/api-guard';
import { resolveVerifiedAttachmentsOnServer } from '@/lib/email-attachments';
import { sendAndLogEmailCampaign } from '@/lib/server-store';
import type { EmailAttachmentMeta } from '@/types/buildx';

export async function POST(req: NextRequest) {
  const denied = await guardMutation(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      subject?: string;
      body?: string;
      audienceSummary?: string;
      recipients?: BulkEmailRecipient[];
      invalidEmails?: string[];
      attachments?: EmailAttachmentMeta[];
    };

    const subject = String(body.subject ?? '');
    const messageBody = String(body.body ?? '');
    const recipients = Array.isArray(body.recipients) ? body.recipients : [];
    const invalidEmails = Array.isArray(body.invalidEmails) ? body.invalidEmails : [];

    const validation = validateBulkEmailInput({
      subject,
      body: messageBody,
      recipientCount: recipients.length,
      invalidEmails,
    });

    if (!validation.valid) {
      return NextResponse.json({ errors: validation.errors }, { status: 400 });
    }

    const attachmentCheck = await resolveVerifiedAttachmentsOnServer(body.attachments);
    if (attachmentCheck.error) {
      return NextResponse.json({ error: attachmentCheck.error }, { status: 400 });
    }

    const result = await sendAndLogEmailCampaign({
      subject: subject.trim(),
      body: messageBody.trim(),
      audienceSummary: String(body.audienceSummary ?? `${recipients.length} recipients`),
      recipients,
      attachments: attachmentCheck.attachments,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Invalid email dispatch payload.' }, { status: 400 });
  }
}
