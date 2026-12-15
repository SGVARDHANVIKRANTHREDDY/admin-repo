import { NextRequest, NextResponse } from 'next/server';
import { validateEmailTemplateInput } from '@/lib/analytics';
import { guardMutation, requireStaffAuth } from '@/lib/api-guard';
import {
  createEmailTemplateOnServer,
  getPublicBuildXState,
} from '@/lib/server-store';
import type { EmailTemplateCategory } from '@/types/buildx';

export async function GET(req: NextRequest) {
  const auth = await requireStaffAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const state = await getPublicBuildXState(auth.user);
  return NextResponse.json({ templates: state.emailTemplates ?? [] });
}

export async function POST(req: NextRequest) {
  const denied = await guardMutation(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      title?: string;
      category?: string;
      description?: string;
      subject?: string;
      body?: string;
    };

    const title = String(body.title ?? '').trim();
    const category = String(body.category ?? 'General').trim();
    const description = String(body.description ?? '').trim();
    const subject = String(body.subject ?? '').trim();
    const messageBody = String(body.body ?? '').trim();

    const validation = validateEmailTemplateInput({
      title,
      category,
      subject,
      body: messageBody,
    });

    if (!validation.valid) {
      return NextResponse.json({ errors: validation.errors }, { status: 400 });
    }

    const result = await createEmailTemplateOnServer({
      title,
      category: category as EmailTemplateCategory,
      description: description.slice(0, 240),
      subject,
      body: messageBody,
    });

    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Invalid email template payload.' }, { status: 400 });
  }
}
