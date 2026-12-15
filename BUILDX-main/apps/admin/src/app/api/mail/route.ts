import { NextRequest, NextResponse } from 'next/server';
import { countMailboxFolders, filterMailMessages } from '@/lib/analytics';
import { requireAuth } from '@/lib/api-guard';
import { getPublicBuildXState } from '@/lib/server-store';
import type { MailFolder } from '@/types/buildx';

export const dynamic = 'force-dynamic';

const VALID_FOLDERS: MailFolder[] = ['inbox', 'sent', 'drafts', 'trash'];

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, { allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  const state = await getPublicBuildXState(auth.user);
  const folderParam = req.nextUrl.searchParams.get('folder') as MailFolder | null;
  const query = req.nextUrl.searchParams.get('q') ?? '';
  const filterParam = (req.nextUrl.searchParams.get('filter') ?? 'all') as
    | 'all'
    | 'unread'
    | 'starred';

  const counts = countMailboxFolders(state.mailbox);
  const messages =
    folderParam && VALID_FOLDERS.includes(folderParam)
      ? filterMailMessages(state.mailbox, {
          folder: folderParam,
          query,
          filter: filterParam,
        })
      : state.mailbox;

  return NextResponse.json({ messages, counts });
}
