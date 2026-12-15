import { NextRequest, NextResponse } from 'next/server';
import { guardMutation } from '@/lib/api-guard';
import { deleteEmailTemplateOnServer } from '@/lib/server-store';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const denied = await guardMutation(req);
  if (denied) return denied;

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return NextResponse.json({ error: 'Template ID is required.' }, { status: 400 });
  }

  const state = await deleteEmailTemplateOnServer(id.trim());
  if (!state) {
    return NextResponse.json({ error: 'Email template not found.' }, { status: 404 });
  }

  return NextResponse.json({ state });
}
