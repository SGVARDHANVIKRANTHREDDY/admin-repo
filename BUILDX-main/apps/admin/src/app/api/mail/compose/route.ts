import { NextRequest, NextResponse } from 'next/server';
import { validateComposeMailInput } from '@/lib/analytics';
import { guardMutation } from '@/lib/api-guard';
import { resolveVerifiedAttachmentsOnServer } from '@/lib/email-attachments';
import {
  saveOrUpdateDraftOnServer,
  sendMailComposeOnServer,
} from '@/lib/server-store';
import type { EmailAttachmentMeta, MailRecipientRef } from '@/types/buildx';

export async function POST(req: NextRequest) {
  const denied = await guardMutation(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      action?: 'send' | 'save_draft';
      draftId?: string;
      to?: MailRecipientRef[];
      invalidEmails?: string[];
      subject?: string;
      body?: string;
      inReplyToId?: string;
      category?: string;
      projectCode?: string;
      attachments?: EmailAttachmentMeta[];
    };

    const action = body.action === 'save_draft' ? 'save_draft' : 'send';
    const to = Array.isArray(body.to) ? body.to : [];
    const invalidEmails = Array.isArray(body.invalidEmails) ? body.invalidEmails : [];
    const subject = String(body.subject ?? '');
    const messageBody = String(body.body ?? '');

    const validation = validateComposeMailInput({
      recipients: to,
      invalidEmails,
      subject,
      body: messageBody,
      isDraft: action === 'save_draft',
    });

    if (!validation.valid) {
      return NextResponse.json({ errors: validation.errors }, { status: 400 });
    }

    const attachmentCheck = await resolveVerifiedAttachmentsOnServer(body.attachments);
    if (attachmentCheck.error) {
      return NextResponse.json({ error: attachmentCheck.error }, { status: 400 });
    }

    if (action === 'save_draft') {
      const result = await saveOrUpdateDraftOnServer({
        draftId: body.draftId,
        to,
        subject,
        body: messageBody,
        projectCode: body.projectCode,
        attachments: attachmentCheck.attachments,
      });
      return NextResponse.json(result);
    }

    const result = await sendMailComposeOnServer({
      draftId: body.draftId,
      to,
      subject,
      body: messageBody,
      inReplyToId: body.inReplyToId,
      category: body.category,
      projectCode: body.projectCode,
      attachments: attachmentCheck.attachments,
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Invalid compose email payload.' }, { status: 400 });
  }
}
