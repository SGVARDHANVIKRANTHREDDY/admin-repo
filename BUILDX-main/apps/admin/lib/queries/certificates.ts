import 'server-only';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import type {
  CertificateCategory,
  CertificateDeliveryLog,
  CertificateRecord,
  CertificateTemplate,
  CertificateTemplateElement,
  UserAccount,
} from '@/types/buildx';

export interface CertificateTemplateLayoutMeta {
  backgroundFileName?: string;
  backgroundMimeType?: string;
  backgroundPreviewUrl?: string;
  widthPt?: number;
  heightPt?: number;
  elements?: CertificateTemplateElement[];
}

function inferCertificateCategory(title: string | null | undefined): CertificateCategory {
  const lower = (title ?? '').toLowerCase();
  if (lower.includes('winner')) return 'Winner Certificate';
  if (lower.includes('runner')) return 'Runner-up Certificate';
  if (lower.includes('volunteer')) return 'Volunteer Certificate';
  if (lower.includes('organizer')) return 'Organizer Certificate';
  if (lower.includes('custom')) return 'Custom Certificate';
  return 'Participation Certificate';
}

export async function listCertificateTemplatesFromSupabase(): Promise<CertificateTemplate[]> {
  const supabase = await createSupabaseServerClient();
  const [tplRes, profilesRes, settingsRes] = await Promise.all([
    supabase
      .from('buildx_certificate_templates')
      .select('*')
      .order('created_at', { ascending: false }),
    supabase.from('profiles').select('id, full_name'),
    supabase
      .from('buildx_platform_settings')
      .select('setting_value')
      .eq('setting_key', 'certificate_template_layouts')
      .maybeSingle(),
  ]);

  const profileNames = new Map((profilesRes.data ?? []).map((p) => [p.id, p.full_name]));
  const layoutMap =
    settingsRes.data?.setting_value &&
    typeof settingsRes.data.setting_value === 'object' &&
    !Array.isArray(settingsRes.data.setting_value)
      ? (settingsRes.data.setting_value as Record<string, CertificateTemplateLayoutMeta>)
      : {};

  return (tplRes.data ?? []).map((t) => {
    const meta = layoutMap[t.id] ?? {};
    const assetPreview =
      meta.backgroundPreviewUrl ??
      (t.template_asset_id
        ? `/api/certificates/templates/assets?id=${encodeURIComponent(t.template_asset_id)}`
        : undefined);
    return {
      id: t.id,
      name: t.template_name,
      description: t.description ?? '',
      backgroundAssetId: t.template_asset_id ?? undefined,
      backgroundFileName: meta.backgroundFileName,
      backgroundMimeType: meta.backgroundMimeType,
      backgroundPreviewUrl: assetPreview,
      widthPt: meta.widthPt ?? 842,
      heightPt: meta.heightPt ?? 595,
      elements: Array.isArray(meta.elements) ? meta.elements : [],
      createdById: t.created_by ?? undefined,
      createdByName: (t.created_by && profileNames.get(t.created_by)) || 'BuildX Admin',
      createdAt: t.created_at,
      updatedAt: t.created_at,
    };
  });
}

export async function listCertificatesFromSupabase(
  user: UserAccount,
  filters?: { eventId?: string; status?: string },
): Promise<CertificateRecord[]> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from('buildx_certificates')
    .select('*')
    .order('created_at', { ascending: false });

  if (filters?.eventId) {
    query = query.eq('related_event_id', filters.eventId);
  }
  if (filters?.status) {
    query = query.eq('status', filters.status.toLowerCase() === 'revoked' ? 'revoked' : 'issued');
  }
  if (user.role === 'student') {
    query = query.eq('student_id', user.id);
  }

  const [certsRes, eventsRes, profilesRes, registryRes, deptsRes] = await Promise.all([
    query,
    supabase.from('buildx_events').select('id, title, starts_at'),
    supabase.from('profiles').select('id, full_name, roll_number, student_registry_id'),
    supabase.from('student_registry').select('id, roll_number, college_email, department_id'),
    supabase.from('departments').select('id, department_code'),
  ]);

  const eventsById = new Map((eventsRes.data ?? []).map((e) => [e.id, e]));
  const profilesById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const regById = new Map((registryRes.data ?? []).map((r) => [r.id, r]));
  const deptById = new Map((deptsRes.data ?? []).map((d) => [d.id, d.department_code]));

  return (certsRes.data ?? []).map((c) => {
    const evt = c.related_event_id ? eventsById.get(c.related_event_id) : undefined;
    const studentProfile = profilesById.get(c.student_id);
    const regEntry = studentProfile?.student_registry_id
      ? regById.get(studentProfile.student_registry_id)
      : undefined;
    const issuer = c.issued_by ? profilesById.get(c.issued_by) : undefined;
    const isRevoked = (c.status ?? '').toLowerCase() === 'revoked' || Boolean(c.revoked_at);
    const rollNumber = studentProfile?.roll_number || regEntry?.roll_number || 'UNKNOWN';

    return {
      id: c.id,
      certificateCode: c.certificate_number,
      eventId: c.related_event_id ?? undefined,
      eventName: evt?.title || c.certificate_title,
      eventDate: (evt?.starts_at ?? c.issued_at).slice(0, 10),
      templateId: 'default-buildx-template',
      category: inferCertificateCategory(c.certificate_title),
      recipientName: studentProfile?.full_name || 'BuildX Student',
      recipientEmail: regEntry?.college_email || `${rollNumber.toLowerCase()}@svce.ac.in`,
      rollNumber,
      departmentCode: (regEntry?.department_id && deptById.get(regEntry.department_id)) || 'GEN',
      issuingOrganization: c.issuing_organization || 'BuildX SVCE',
      issueDate: c.issued_at.slice(0, 10),
      validityStatus: isRevoked ? 'Revoked' : 'Valid',
      revokedAt: c.revoked_at ?? undefined,
      revocationReason: c.revocation_reason ?? undefined,
      distributionStatus: 'Generated',
      pdfAttachmentId: c.certificate_asset_id ?? undefined,
      verificationUrl: c.certificate_url || `/verify/${encodeURIComponent(c.verification_code)}`,
      customFields: {},
      createdByName: issuer?.full_name || 'BuildX Admin',
      createdAt: c.created_at,
      updatedAt: c.revoked_at ?? c.created_at,
    };
  });
}

export async function listCertificateDeliveriesFromSupabase(
  certificateId: string,
): Promise<CertificateDeliveryLog[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('email_outbox')
    .select('id, to_email, subject, status, attempts, last_error, sent_at, created_at, payload')
    .contains('payload', { certificate_id: certificateId })
    .order('created_at', { ascending: false });

  return (data ?? []).map((row) => {
    const p =
      row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
        ? (row.payload as Record<string, unknown>)
        : {};
    const statusLower = (row.status ?? '').toLowerCase();
    return {
      id: row.id,
      certificateId,
      certificateCode:
        typeof p.certificate_code === 'string' ? p.certificate_code : row.subject,
      recipientEmail: row.to_email,
      deliveryMode:
        statusLower === 'sent'
          ? 'smtp'
          : statusLower === 'failed'
            ? 'failed'
            : 'server_queue',
      status:
        statusLower === 'sent'
          ? 'Sent'
          : statusLower === 'failed'
            ? 'Failed'
            : 'Queued',
      message: row.last_error || row.subject,
      attemptCount: row.attempts ?? 0,
      createdAt: row.created_at,
      lastAttemptAt: row.sent_at ?? row.created_at,
    };
  });
}
