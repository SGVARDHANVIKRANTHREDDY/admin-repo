import 'server-only';

import crypto from 'node:crypto';
import { loadAttachmentPayloadsForRelay } from '@/lib/email-attachments';
import { dispatchPersonalizedEmailItems } from '@/lib/email-transport';
import {
  buildRecordPlaceholderMap,
  findMissingPlaceholdersInRecords,
  renderPersonalizedTemplate,
} from '@/lib/spreadsheet-engine';
import { loadSupabaseBuildXState } from '@/lib/queries/supabase-state';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { enqueueEmailOutboxRows } from '@/lib/supabase/outbox';
import { recordPersonalizedEmailBatchLogInSupabaseAction } from '@/lib/actions/supabase-state';
import type {
  BulkMailColumnConfigField,
  BulkMailColumnTemplate,
  EmailAttachmentMeta,
  EmailDispatchBatch,
  EmailDispatchItem,
  ImportColumnMappingItem,
  ImportDestinationField,
  ImportMappedRecord,
  ImportMappingPreset,
  ImportPresetScope,
  ImportValidationSummary,
  UserAccount,
} from '@/types/buildx';
import type { Json } from '@/types/database';

const IMPORT_PRESETS_KEY = 'import_mapping_presets';
const BULK_MAIL_TEMPLATES_KEY = 'bulk_mail_column_templates';

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

async function readSettingsArray<T>(settingKey: string): Promise<T[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('buildx_platform_settings')
    .select('setting_value')
    .eq('setting_key', settingKey)
    .maybeSingle();
  return Array.isArray(data?.setting_value) ? (data.setting_value as unknown as T[]) : [];
}

async function writeSettingsArray<T>(settingKey: string, items: T[], actorId?: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('buildx_platform_settings').upsert(
    {
      setting_key: settingKey,
      setting_value: items as unknown as NonNullable<Json>,
      updated_by: actorId ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'setting_key' },
  );
  if (error) throw new Error(error.message);
}

export async function listImportMappingPresetsSupabase(
  scope?: ImportPresetScope,
): Promise<ImportMappingPreset[]> {
  const mapped = await readSettingsArray<ImportMappingPreset>(IMPORT_PRESETS_KEY);
  if (!scope || scope === 'shared') return mapped;
  return mapped.filter((p) => p.scope === scope || p.scope === 'shared');
}

export async function createImportMappingPresetSupabase(
  actor: UserAccount,
  input: {
    name: string;
    scope: ImportPresetScope;
    description?: string;
    mappings: ImportColumnMappingItem[];
    customFields?: ImportDestinationField[];
  },
): Promise<ImportMappingPreset> {
  const existing = await readSettingsArray<ImportMappingPreset>(IMPORT_PRESETS_KEY);
  const now = new Date().toISOString();
  const created: ImportMappingPreset = {
    id: makeUid('imp-preset'),
    name: input.name.trim(),
    scope: input.scope,
    description: input.description?.trim() ?? undefined,
    mappings: input.mappings ?? [],
    customFields: input.customFields ?? [],
    createdById: actor.id,
    createdByName: actor.name,
    createdAt: now,
    updatedAt: now,
  };
  await writeSettingsArray(IMPORT_PRESETS_KEY, [created, ...existing], actor.id);
  return created;
}

export async function updateImportMappingPresetSupabase(
  id: string,
  input: {
    name?: string;
    scope?: ImportPresetScope;
    description?: string;
    mappings?: ImportColumnMappingItem[];
    customFields?: ImportDestinationField[];
  },
): Promise<ImportMappingPreset | null> {
  const existing = await readSettingsArray<ImportMappingPreset>(IMPORT_PRESETS_KEY);
  const idx = existing.findIndex((p) => p.id === id);
  if (idx < 0) return null;
  const updated: ImportMappingPreset = {
    ...existing[idx]!,
    name: input.name !== undefined ? input.name.trim() : existing[idx]!.name,
    scope: input.scope ?? existing[idx]!.scope,
    description: input.description !== undefined ? input.description.trim() : existing[idx]!.description,
    mappings: input.mappings ?? existing[idx]!.mappings,
    customFields: input.customFields ?? existing[idx]!.customFields,
    updatedAt: new Date().toISOString(),
  };
  const next = [...existing];
  next[idx] = updated;
  await writeSettingsArray(IMPORT_PRESETS_KEY, next);
  return updated;
}

export async function deleteImportMappingPresetSupabase(id: string): Promise<boolean> {
  const existing = await readSettingsArray<ImportMappingPreset>(IMPORT_PRESETS_KEY);
  const next = existing.filter((p) => p.id !== id);
  if (next.length === existing.length) return false;
  await writeSettingsArray(IMPORT_PRESETS_KEY, next);
  return true;
}

export async function recordImportJobInSupabase(
  actor: UserAccount,
  input: {
    scope: ImportPresetScope;
    fileName: string;
    worksheetName: string;
    summary: ImportValidationSummary;
  },
): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const jobId = crypto.randomUUID();
  await supabase.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: 'Spreadsheet Imported',
    entity_table: 'buildx_background_jobs',
    entity_id: jobId,
    metadata: {
      scope: input.scope,
      fileName: input.fileName,
      worksheetName: input.worksheetName,
      totalRows: input.summary.totalRows,
      validRows: input.summary.validRows,
      invalidRows: input.summary.invalidRows,
      duplicateRows: input.summary.duplicateRows,
    },
  });
  return jobId;
}

export async function listBulkMailColumnTemplatesSupabase(): Promise<BulkMailColumnTemplate[]> {
  return readSettingsArray<BulkMailColumnTemplate>(BULK_MAIL_TEMPLATES_KEY);
}

export async function saveBulkMailColumnTemplateSupabase(
  input: {
    id?: string;
    name: string;
    description?: string;
    columns: BulkMailColumnConfigField[];
  },
  actor: UserAccount,
): Promise<BulkMailColumnTemplate> {
  const existing = await readSettingsArray<BulkMailColumnTemplate>(BULK_MAIL_TEMPLATES_KEY);
  const id = input.id?.trim() || makeUid('bmct');
  const now = new Date().toISOString();
  const prev = existing.find((t) => t.id === id);
  const saved: BulkMailColumnTemplate = {
    id,
    name: input.name.trim(),
    description: input.description?.trim() ?? undefined,
    columns: input.columns,
    createdById: prev?.createdById ?? actor.id,
    createdByName: prev?.createdByName ?? actor.name,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };
  const next = [saved, ...existing.filter((t) => t.id !== id)];
  await writeSettingsArray(BULK_MAIL_TEMPLATES_KEY, next, actor.id);
  return saved;
}

export async function deleteBulkMailColumnTemplateSupabase(id: string): Promise<boolean> {
  const existing = await readSettingsArray<BulkMailColumnTemplate>(BULK_MAIL_TEMPLATES_KEY);
  const next = existing.filter((t) => t.id !== id);
  if (next.length === existing.length) return false;
  await writeSettingsArray(BULK_MAIL_TEMPLATES_KEY, next);
  return true;
}

function summarizeBatchFromOutbox(
  batchId: string,
  rows: Array<{
    id: string;
    to_email: string;
    subject: string;
    text_body: string | null;
    status: string;
    last_error: string | null;
    attempts: number;
    sent_at: string | null;
    created_at: string;
    payload: Json | null;
  }>,
  profileNames: Map<string, string>,
): { batch: EmailDispatchBatch; items: EmailDispatchItem[] } {
  const firstPayload =
    rows[0]?.payload && typeof rows[0].payload === 'object'
      ? (rows[0].payload as Record<string, unknown>)
      : {};
  const sentCount = rows.filter((r) => r.status === 'sent').length;
  const failedCount = rows.filter((r) => r.status === 'failed').length;
  const queuedCount = rows.length - sentCount - failedCount;
  const status: EmailDispatchBatch['status'] =
    failedCount > 0 && sentCount + queuedCount === 0
      ? 'Failed'
      : failedCount > 0
        ? 'Partial Failure'
        : queuedCount > 0
          ? 'Pending'
          : 'Completed';

  const items: EmailDispatchItem[] = rows.map((r) => {
    const p = r.payload && typeof r.payload === 'object' ? (r.payload as Record<string, unknown>) : {};
    return {
      id: r.id,
      batchId,
      recipientName: typeof p.recipient_name === 'string' ? p.recipient_name : r.to_email,
      recipientEmail: r.to_email,
      renderedSubject: r.subject,
      renderedBody: r.text_body ?? '',
      status: r.status === 'sent' ? 'Sent' : r.status === 'failed' ? 'Failed' : 'Queued',
      errorMessage: r.last_error ?? undefined,
      retryCount: r.attempts ?? 0,
      lastAttemptAt: r.sent_at ?? r.created_at,
    };
  });

  const actorId = typeof firstPayload.created_by_id === 'string' ? firstPayload.created_by_id : undefined;

  return {
    batch: {
      id: batchId,
      subjectTemplate:
        typeof firstPayload.subject_template === 'string'
          ? firstPayload.subject_template
          : rows[0]?.subject || 'Batch Email',
      bodyTemplate:
        typeof firstPayload.body_template === 'string'
          ? firstPayload.body_template
          : rows[0]?.text_body || '',
      audienceSummary:
        typeof firstPayload.audience_summary === 'string'
          ? firstPayload.audience_summary
          : `${rows.length} recipient(s)`,
      totalRecipients: rows.length,
      sentCount,
      failedCount,
      queuedCount,
      status,
      deliveryMode: firstPayload.delivery_mode === 'smtp' ? 'smtp' : 'server_queue',
      createdByName: (actorId && profileNames.get(actorId)) || 'BuildX Admin',
      createdAt: rows[0]?.created_at || new Date().toISOString(),
      updatedAt: rows[rows.length - 1]?.sent_at || rows[0]?.created_at || new Date().toISOString(),
    },
    items,
  };
}

export async function listEmailDispatchBatchesSupabase(
  limit = 25,
): Promise<EmailDispatchBatch[]> {
  const supabase = await createSupabaseServerClient();
  const [outboxRes, profilesRes] = await Promise.all([
    supabase.from('email_outbox').select('*').order('created_at', { ascending: false }).limit(250),
    supabase.from('profiles').select('id, full_name'),
  ]);

  const profileNames = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.full_name ?? 'BuildX Admin']),
  );
  const grouped = new Map<string, NonNullable<typeof outboxRes.data>>();
  for (const row of outboxRes.data ?? []) {
    const p = row.payload && typeof row.payload === 'object' ? (row.payload as Record<string, unknown>) : {};
    const batchId = typeof p.batch_id === 'string' ? p.batch_id : null;
    if (!batchId) continue;
    const arr = grouped.get(batchId) ?? [];
    arr.push(row);
    grouped.set(batchId, arr);
  }

  return Array.from(grouped.entries())
    .slice(0, limit)
    .map(([batchId, rows]) => summarizeBatchFromOutbox(batchId, rows, profileNames).batch);
}

export async function getEmailDispatchBatchWithItemsSupabase(
  batchId: string,
): Promise<{ batch: EmailDispatchBatch; items: EmailDispatchItem[] } | null> {
  const supabase = await createSupabaseServerClient();
  const [outboxRes, profilesRes] = await Promise.all([
    supabase
      .from('email_outbox')
      .select('*')
      .contains('payload', { batch_id: batchId })
      .order('created_at'),
    supabase.from('profiles').select('id, full_name'),
  ]);

  if (!outboxRes.data?.length) return null;
  const profileNames = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.full_name ?? 'BuildX Admin']),
  );
  return summarizeBatchFromOutbox(batchId, outboxRes.data, profileNames);
}

export async function createAndDispatchPersonalizedEmailBatchSupabase(
  input: {
    subjectTemplate: string;
    bodyTemplate: string;
    audienceSummary: string;
    records: ImportMappedRecord[];
    attachments?: EmailAttachmentMeta[];
    ignoreUnmappedWarnings?: boolean;
  },
  actor: UserAccount,
): Promise<{
  batch: EmailDispatchBatch;
  missingPlaceholders: string[];
  deliveryNote: string;
}> {
  if (!input.subjectTemplate.trim() || !input.bodyTemplate.trim()) {
    throw new Error('Subject and body templates are required.');
  }

  const missingPlaceholders = findMissingPlaceholdersInRecords(
    [input.subjectTemplate, input.bodyTemplate],
    input.records,
  );
  if (missingPlaceholders.length > 0 && !input.ignoreUnmappedWarnings) {
    throw new Error(`Missing placeholder values detected for: ${missingPlaceholders.join(', ')}.`);
  }

  const state = await loadSupabaseBuildXState(actor);
  const relayAttachments = await loadAttachmentPayloadsForRelay(input.attachments);
  const itemsPrepared = input.records.map((rec) => {
    const vars = buildRecordPlaceholderMap(rec);
    return {
      recipientName: rec.name || rec.email,
      recipientEmail: rec.email,
      renderedSubject: renderPersonalizedTemplate(input.subjectTemplate, vars),
      renderedBody: renderPersonalizedTemplate(input.bodyTemplate, vars),
    };
  });

  const relayRes = await dispatchPersonalizedEmailItems(
    itemsPrepared.map((i) => ({
      recipientName: i.recipientName,
      recipientEmail: i.recipientEmail,
      subject: i.renderedSubject,
      text: i.renderedBody,
      attachments: relayAttachments,
    })),
    state.settings.email,
  );

  const batchId = makeUid('ebatch');
  const supabase = await createSupabaseServerClient();
  const now = new Date().toISOString();

  if (itemsPrepared.length > 0) {
    await enqueueEmailOutboxRows(
      supabase,
      itemsPrepared.map((it, idx) => {
        const outcome = relayRes.outcomes[idx];
        const status =
          outcome?.status === 'Sent'
            ? 'sent'
            : outcome?.status === 'Failed'
              ? 'failed'
              : 'queued';
        return {
          toEmail: it.recipientEmail,
          subject: it.renderedSubject,
          textBody: it.renderedBody,
          status,
          attempts: 1,
          lastError: outcome?.error ?? null,
          sentAt: status === 'sent' ? now : null,
          createdBy: actor.id,
          payload: {
            batch_id: batchId,
            recipient_name: it.recipientName,
            audience_summary: input.audienceSummary.trim(),
            subject_template: input.subjectTemplate.trim(),
            body_template: input.bodyTemplate.trim(),
            delivery_mode: relayRes.deliveryMode,
            created_by_id: actor.id,
          },
        };
      }),
    );
  }

  const sentCount = relayRes.outcomes.filter((r) => r.status === 'Sent').length;
  const queuedCount = relayRes.outcomes.filter((r) => r.status === 'Queued').length;
  const failedCount = relayRes.outcomes.filter((r) => r.status === 'Failed').length;

  await recordPersonalizedEmailBatchLogInSupabaseAction({
    actorUser: actor,
    subject: input.subjectTemplate,
    audienceSummary: input.audienceSummary,
    recipients: input.records.map((r) => ({
      name: r.name,
      email: r.email,
      departmentCode: r.department,
    })),
    bodyPreview: itemsPrepared[0]?.renderedBody ?? input.bodyTemplate,
    deliveryMode: relayRes.deliveryMode,
    auditSummary: `Dispatched personalized batch (${sentCount} sent, ${queuedCount} queued, ${failedCount} failed)`,
    attachments: input.attachments,
  });

  const batchStatus: EmailDispatchBatch['status'] =
    failedCount > 0 && sentCount + queuedCount === 0
      ? 'Failed'
      : failedCount > 0
        ? 'Partial Failure'
        : queuedCount > 0
          ? 'Pending'
          : 'Completed';

  return {
    batch: {
      id: batchId,
      subjectTemplate: input.subjectTemplate.trim(),
      bodyTemplate: input.bodyTemplate.trim(),
      audienceSummary: input.audienceSummary.trim(),
      totalRecipients: itemsPrepared.length,
      sentCount,
      failedCount,
      queuedCount,
      status: batchStatus,
      deliveryMode: relayRes.deliveryMode,
      createdByName: actor.name,
      createdAt: now,
      updatedAt: now,
    },
    missingPlaceholders,
    deliveryNote: relayRes.note,
  };
}

export async function retryFailedEmailBatchItemsSupabase(
  batchId: string,
  actor: UserAccount,
  options?: { includeQueued?: boolean },
): Promise<{
  batch: EmailDispatchBatch;
  retriedCount: number;
  deliveryNote: string;
} | null> {
  const existing = await getEmailDispatchBatchWithItemsSupabase(batchId);
  if (!existing) return null;

  const toRetry = existing.items.filter(
    (i) => i.status === 'Failed' || (options?.includeQueued && i.status === 'Queued'),
  );
  if (toRetry.length === 0) {
    return { batch: existing.batch, retriedCount: 0, deliveryNote: 'No pending items to retry.' };
  }

  const state = await loadSupabaseBuildXState(actor);
  const res = await dispatchPersonalizedEmailItems(
    toRetry.map((i) => ({
      recipientName: i.recipientName,
      recipientEmail: i.recipientEmail,
      subject: i.renderedSubject,
      text: i.renderedBody,
    })),
    state.settings.email,
  );

  const supabase = await createSupabaseServerClient();
  const now = new Date().toISOString();
  for (let idx = 0; idx < toRetry.length; idx += 1) {
    const item = toRetry[idx]!;
    const outcome = res.outcomes[idx];
    const nextStatus =
      outcome?.status === 'Sent' ? 'sent' : outcome?.status === 'Failed' ? 'failed' : 'queued';
    await supabase
      .from('email_outbox')
      .update({
        status: nextStatus,
        attempts: item.retryCount + 1,
        last_error: outcome?.error ?? null,
        sent_at: nextStatus === 'sent' ? now : null,
      })
      .eq('id', item.id);
  }

  const refreshed = await getEmailDispatchBatchWithItemsSupabase(batchId);
  return {
    batch: refreshed?.batch ?? existing.batch,
    retriedCount: toRetry.length,
    deliveryNote: res.note,
  };
}
