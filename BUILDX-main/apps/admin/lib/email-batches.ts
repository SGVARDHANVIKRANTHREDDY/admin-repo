import 'server-only';

import {
  createAndDispatchPersonalizedEmailBatchSupabase,
  getEmailDispatchBatchWithItemsSupabase,
  listEmailDispatchBatchesSupabase,
  retryFailedEmailBatchItemsSupabase,
} from '@/lib/actions/supabase-imports-batches';
import type {
  EmailAttachmentMeta,
  EmailDispatchBatch,
  EmailDispatchItem,
  ImportMappedRecord,
  UserAccount,
} from '@/types/buildx';

export async function listEmailDispatchBatches(limit: number = 25): Promise<EmailDispatchBatch[]> {
  return listEmailDispatchBatchesSupabase(limit);
}

export async function getEmailDispatchBatchWithItems(batchId: string): Promise<{
  batch: EmailDispatchBatch;
  items: EmailDispatchItem[];
} | null> {
  return getEmailDispatchBatchWithItemsSupabase(batchId);
}

export async function createAndDispatchPersonalizedEmailBatch(
  input: {
    subjectTemplate: string;
    bodyTemplate: string;
    audienceSummary: string;
    records: ImportMappedRecord[];
    attachments?: EmailAttachmentMeta[];
    ignoreUnmappedWarnings?: boolean;
  },
  actorUser: UserAccount,
): Promise<{
  batch: EmailDispatchBatch;
  missingPlaceholders: string[];
  deliveryNote: string;
}> {
  return createAndDispatchPersonalizedEmailBatchSupabase(input, actorUser);
}

export async function retryFailedEmailBatchItems(
  batchId: string,
  actorUser: UserAccount,
  options?: { includeQueued?: boolean },
): Promise<{ batch: EmailDispatchBatch; retriedCount: number; deliveryNote: string } | null> {
  return retryFailedEmailBatchItemsSupabase(batchId, actorUser, options);
}
