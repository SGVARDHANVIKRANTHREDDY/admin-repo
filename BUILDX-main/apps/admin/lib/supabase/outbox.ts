import { currentSignerName, signEmail } from '@/lib/email-signature';
import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/types/database';

export interface OutboxEnqueueInput {
  toEmail: string;
  subject: string;
  textBody: string;
  status: string;
  attempts?: number;
  lastError?: string | null;
  sentAt?: string | null;
  createdBy?: string | null;
  payload?: Record<string, unknown>;
}

async function resolveDefaultSenderIdentityId(
  supabase: SupabaseClient<Database>,
): Promise<string | null> {
  const { data: existing } = await supabase
    .from('email_sender_identities')
    .select('id')
    .eq('is_enabled', true)
    .order('is_system', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing?.id) return existing.id;

  const { data: created } = await supabase
    .from('email_sender_identities')
    .insert({
      display_name: 'BuildX Official',
      email_address: 'noreply@buildxsvce.me',
      is_enabled: true,
      is_system: true,
    })
    .select('id')
    .maybeSingle();

  return created?.id ?? null;
}

export async function enqueueEmailOutboxRows(
  supabase: SupabaseClient<Database>,
  rows: OutboxEnqueueInput[],
): Promise<string | null> {
  if (rows.length === 0) return null;
  const senderIdentityId = await resolveDefaultSenderIdentityId(supabase);
  if (!senderIdentityId) return null;

  const signer = await currentSignerName();
  const inserts: Database['public']['Tables']['email_outbox']['Insert'][] = rows.map((row) => ({
    sender_identity_id: senderIdentityId,
    to_email: row.toEmail,
    subject: row.subject,
    text_body: row.status === 'draft' ? row.textBody : signEmail(row.textBody, signer),
    status: row.status,
    attempts: row.attempts ?? 1,
    last_error: row.lastError ?? null,
    sent_at: row.sentAt ?? null,
    created_by: row.createdBy ?? null,
    payload: (row.payload ?? {}) as unknown as NonNullable<Json>,
  }));

  const { data } = await supabase.from('email_outbox').insert(inserts).select('id').limit(1);
  return data?.[0]?.id ?? null;
}
