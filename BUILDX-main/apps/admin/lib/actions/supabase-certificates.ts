import 'server-only';

import crypto from 'node:crypto';
import { dispatchPersonalizedEmailItems } from '@/lib/email-transport';
import { generateCertificatePdfBuffer, type CertificateRenderValues } from '@/lib/pdf-certificate';
import {
  canGenerateCertificatesForEvent,
  canManageCertificateTemplates,
} from '@/lib/permissions';
import {
  type CertificateTemplateLayoutMeta,
  listCertificateDeliveriesFromSupabase,
  listCertificatesFromSupabase,
  listCertificateTemplatesFromSupabase,
} from '@/lib/queries/certificates';
import type { Json } from '@buildx/db/types';
import { listEventRegistrationsFromSupabase } from '@/lib/queries/events';
import { loadSupabaseBuildXState } from '@/lib/queries/supabase-state';
import { getEventByIdSupabaseAction } from '@/lib/actions/supabase-events';
import { appendBuildXNotificationAndAuditInSupabaseAction } from '@/lib/actions/supabase-state';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { enqueueEmailOutboxRows } from '@/lib/supabase/outbox';
import { SUPABASE_PRIVATE_BUCKET, uploadObjectToSupabaseStorage } from '@/lib/supabase/storage';
import { buildZipArchive } from '@/lib/zip-builder';
import type {
  CertificateCategory,
  CertificateDeliveryLog,
  CertificateRecord,
  CertificateTemplate,
  CertificateTemplateElement,
  EventRecord,
  EventRegistration,
  ImportMappedRecord,
  PublicCertificateVerification,
  UserAccount,
} from '@/types/buildx';
import type { Database } from '@/types/database';

function buildCertRenderVars(cert: CertificateRecord): CertificateRenderValues {
  const effectiveCategory =
    cert.category === 'Custom Certificate' && cert.customCategoryLabel
      ? cert.customCategoryLabel
      : cert.category;

  return {
    ...(cert.customFields ?? {}),
    organization_name: cert.customFields?.organization_name ?? cert.issuingOrganization,
    issue_date: cert.customFields?.issue_date ?? cert.issueDate,
    student_name: cert.recipientName,
    roll_number: cert.rollNumber,
    email: cert.recipientEmail,
    department: cert.departmentCode,
    event_name: cert.eventName,
    event_date: cert.eventDate,
    certificate_type: effectiveCategory,
    certificate_id: cert.certificateCode,
    verification_url: cert.verificationUrl,
  };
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

export async function getCertificateByIdSupabaseAction(id: string): Promise<CertificateRecord | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('buildx_certificates')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (!data) return null;

  const [evtRes, studentRes, issuerRes, deptsRes] = await Promise.all([
    data.related_event_id
      ? supabase.from('buildx_events').select('id, title, starts_at').eq('id', data.related_event_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from('profiles')
      .select('id, full_name, roll_number, student_registry_id')
      .eq('id', data.student_id)
      .maybeSingle(),
    data.issued_by
      ? supabase.from('profiles').select('id, full_name').eq('id', data.issued_by).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from('departments').select('id, department_code'),
  ]);

  let collegeEmail: string | undefined;
  let deptId: string | null | undefined;
  if (studentRes.data?.student_registry_id) {
    const { data: reg } = await supabase
      .from('student_registry')
      .select('college_email, department_id')
      .eq('id', studentRes.data.student_registry_id)
      .maybeSingle();
    collegeEmail = reg?.college_email;
    deptId = reg?.department_id;
  }

  const deptById = new Map((deptsRes.data ?? []).map((d) => [d.id, d.department_code]));
  const rollNumber = studentRes.data?.roll_number || 'UNKNOWN';
  const isRevoked = (data.status ?? '').toLowerCase() === 'revoked' || Boolean(data.revoked_at);

  return {
    id: data.id,
    certificateCode: data.certificate_number,
    eventId: data.related_event_id ?? undefined,
    eventName: evtRes.data?.title || data.certificate_title,
    eventDate: (evtRes.data?.starts_at ?? data.issued_at).slice(0, 10),
    templateId: 'default-buildx-template',
    category: inferCertificateCategory(data.certificate_title),
    recipientName: studentRes.data?.full_name || 'BuildX Student',
    recipientEmail: collegeEmail || `${rollNumber.toLowerCase()}@svce.ac.in`,
    rollNumber,
    departmentCode: (deptId && deptById.get(deptId)) || 'GEN',
    issuingOrganization: data.issuing_organization || 'BuildX SVCE',
    issueDate: data.issued_at.slice(0, 10),
    validityStatus: isRevoked ? 'Revoked' : 'Valid',
    revokedAt: data.revoked_at ?? undefined,
    revocationReason: data.revocation_reason ?? undefined,
    distributionStatus: 'Generated',
    pdfAttachmentId: data.certificate_asset_id ?? undefined,
    verificationUrl: data.certificate_url || `/verify/${encodeURIComponent(data.verification_code)}`,
    createdByName: issuerRes.data?.full_name || 'BuildX Admin',
    createdAt: data.created_at,
    updatedAt: data.revoked_at ?? data.created_at,
  };
}

const TEMPLATE_LAYOUTS_KEY = 'certificate_template_layouts';

async function upsertCertificateTemplateLayoutMeta(
  templateId: string,
  meta: CertificateTemplateLayoutMeta,
  actorId?: string,
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('buildx_platform_settings')
    .select('setting_value')
    .eq('setting_key', TEMPLATE_LAYOUTS_KEY)
    .maybeSingle();
  const existing =
    data?.setting_value && typeof data.setting_value === 'object' && !Array.isArray(data.setting_value)
      ? (data.setting_value as Record<string, CertificateTemplateLayoutMeta>)
      : {};
  const next = { ...existing, [templateId]: meta };
  await supabase.from('buildx_platform_settings').upsert(
    {
      setting_key: TEMPLATE_LAYOUTS_KEY,
      setting_value: next as unknown as NonNullable<Json>,
      updated_by: actorId ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'setting_key' },
  );
}

async function deleteCertificateTemplateLayoutMeta(templateId: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('buildx_platform_settings')
    .select('setting_value')
    .eq('setting_key', TEMPLATE_LAYOUTS_KEY)
    .maybeSingle();
  if (!data?.setting_value || typeof data.setting_value !== 'object' || Array.isArray(data.setting_value)) {
    return;
  }
  const next = { ...(data.setting_value as Record<string, CertificateTemplateLayoutMeta>) };
  delete next[templateId];
  await supabase
    .from('buildx_platform_settings')
    .update({ setting_value: next as unknown as NonNullable<Json>, updated_at: new Date().toISOString() })
    .eq('setting_key', TEMPLATE_LAYOUTS_KEY);
}

export async function createCertificateTemplateInSupabaseAction(
  input: {
    name: string;
    description: string;
    backgroundAssetId?: string;
    backgroundFileName?: string;
    backgroundMimeType?: string;
    backgroundPreviewUrl?: string;
    widthPt?: number;
    heightPt?: number;
    elements: CertificateTemplateElement[];
  },
  actor: UserAccount,
): Promise<CertificateTemplate> {
  if (!canManageCertificateTemplates(actor)) {
    throw new Error('Permission denied to create certificate templates.');
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('buildx_certificate_templates')
    .insert({
      template_name: input.name.trim(),
      description: input.description?.trim() || null,
      template_asset_id: input.backgroundAssetId ?? null,
      created_by: actor.id,
      is_active: true,
    })
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Failed to create template.');

  const layoutMeta: CertificateTemplateLayoutMeta = {
    backgroundFileName: input.backgroundFileName,
    backgroundMimeType: input.backgroundMimeType,
    backgroundPreviewUrl:
      input.backgroundPreviewUrl ??
      (data.template_asset_id
        ? `/api/certificates/templates/assets?id=${encodeURIComponent(data.template_asset_id)}`
        : undefined),
    widthPt: input.widthPt ?? 842,
    heightPt: input.heightPt ?? 595,
    elements: input.elements ?? [],
  };
  await upsertCertificateTemplateLayoutMeta(data.id, layoutMeta, actor.id);

  return {
    id: data.id,
    name: data.template_name,
    description: data.description ?? '',
    backgroundAssetId: data.template_asset_id ?? undefined,
    backgroundFileName: layoutMeta.backgroundFileName,
    backgroundMimeType: layoutMeta.backgroundMimeType,
    backgroundPreviewUrl: layoutMeta.backgroundPreviewUrl,
    widthPt: layoutMeta.widthPt ?? 842,
    heightPt: layoutMeta.heightPt ?? 595,
    elements: layoutMeta.elements ?? [],
    createdById: data.created_by ?? undefined,
    createdByName: actor.name,
    createdAt: data.created_at,
    updatedAt: data.created_at,
  };
}

export async function updateCertificateTemplateInSupabaseAction(
  id: string,
  patch: Partial<{
    name: string;
    description: string;
    backgroundAssetId: string | null;
    backgroundFileName: string | null;
    backgroundMimeType: string | null;
    backgroundPreviewUrl: string | null;
    widthPt: number;
    heightPt: number;
    elements: CertificateTemplateElement[];
  }>,
  actor: UserAccount,
): Promise<CertificateTemplate | null> {
  if (!canManageCertificateTemplates(actor)) {
    throw new Error('Permission denied.');
  }
  const supabase = await createSupabaseServerClient();
  const updatePayload: Database['public']['Tables']['buildx_certificate_templates']['Update'] = {};
  if (patch.name !== undefined) updatePayload.template_name = patch.name.trim();
  if (patch.description !== undefined) updatePayload.description = patch.description.trim();
  if (patch.backgroundAssetId !== undefined) updatePayload.template_asset_id = patch.backgroundAssetId;

  const { data } = await supabase
    .from('buildx_certificate_templates')
    .update(updatePayload)
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (!data) return null;

  const existingTemplates = await listCertificateTemplatesFromSupabase();
  const existing = existingTemplates.find((t) => t.id === id);
  const nextMeta: CertificateTemplateLayoutMeta = {
    backgroundFileName:
      patch.backgroundFileName === null ? undefined : (patch.backgroundFileName ?? existing?.backgroundFileName),
    backgroundMimeType:
      patch.backgroundMimeType === null ? undefined : (patch.backgroundMimeType ?? existing?.backgroundMimeType),
    backgroundPreviewUrl:
      patch.backgroundPreviewUrl === null
        ? undefined
        : (patch.backgroundPreviewUrl ?? existing?.backgroundPreviewUrl),
    widthPt: patch.widthPt ?? existing?.widthPt ?? 842,
    heightPt: patch.heightPt ?? existing?.heightPt ?? 595,
    elements: patch.elements ?? existing?.elements ?? [],
  };
  await upsertCertificateTemplateLayoutMeta(data.id, nextMeta, actor.id);

  return {
    id: data.id,
    name: data.template_name,
    description: data.description ?? '',
    backgroundAssetId: data.template_asset_id ?? undefined,
    backgroundFileName: nextMeta.backgroundFileName,
    backgroundMimeType: nextMeta.backgroundMimeType,
    backgroundPreviewUrl: nextMeta.backgroundPreviewUrl,
    widthPt: nextMeta.widthPt ?? 842,
    heightPt: nextMeta.heightPt ?? 595,
    elements: nextMeta.elements ?? [],
    createdById: data.created_by ?? undefined,
    createdByName: actor.name,
    createdAt: data.created_at,
    updatedAt: data.created_at,
  };
}

export async function deleteCertificateTemplateInSupabaseAction(
  id: string,
  actor: UserAccount,
): Promise<boolean> {
  if (!canManageCertificateTemplates(actor)) {
    throw new Error('Permission denied.');
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('buildx_certificate_templates').delete().eq('id', id);
  if (!error) {
    await deleteCertificateTemplateLayoutMeta(id);
  }
  return !error;
}

export async function getEligibleEventParticipantsSupabaseAction(
  eventId: string,
  actor: UserAccount,
  filters?: {
    department?: string;
    certificateCategory?: string;
    onlyMissingCertificate?: boolean;
  },
): Promise<{
  event: EventRecord | null;
  participants: Array<EventRegistration & { alreadyIssuedCode?: string }>;
}> {
  const event = await getEventByIdSupabaseAction(eventId, actor);
  if (!event) throw new Error('Event not found.');
  if (!canGenerateCertificatesForEvent(actor, event)) {
    throw new Error('Permission denied.');
  }

  const [regs, existingCerts] = await Promise.all([
    listEventRegistrationsFromSupabase(eventId, actor),
    listCertificatesFromSupabase(actor, { eventId }),
  ]);
  const issuedCodeMap = new Map(
    existingCerts
      .filter((c) => c.validityStatus === 'Valid')
      .map((c) => [c.recipientEmail.toLowerCase(), c.certificateCode]),
  );

  const participants = regs
    .filter((r) => {
      if (r.status !== 'Confirmed') return false;
      if (event.certificateEligibilityRule === 'present_only' && r.attendanceStatus !== 'Present') {
        return false;
      }
      if (filters?.department && filters.department !== 'ALL' && r.departmentCode !== filters.department) {
        return false;
      }
      if (
        filters?.certificateCategory &&
        filters.certificateCategory !== 'ALL' &&
        (r.certificateCategory ?? 'Participation Certificate') !== filters.certificateCategory
      ) {
        return false;
      }
      if (filters?.onlyMissingCertificate && issuedCodeMap.has(r.studentEmail.toLowerCase())) {
        return false;
      }
      return true;
    })
    .map((r) => ({
      ...r,
      alreadyIssuedCode: issuedCodeMap.get(r.studentEmail.toLowerCase()),
    }));

  return { event, participants };
}

export async function bulkGenerateCertificatesInSupabaseAction(
  input: {
    eventId?: string;
    eventName?: string;
    eventDate?: string;
    templateId: string;
    source: 'event_registrations' | 'spreadsheet_import';
    category: CertificateCategory;
    customCategoryLabel?: string;
    registrationIds?: string[];
    importedRecords?: ImportMappedRecord[];
    regenerate?: boolean;
    sendEmailNow?: boolean;
    originBaseUrl?: string;
  },
  actor: UserAccount,
): Promise<{
  issued: CertificateRecord[];
  regenerated: CertificateRecord[];
  skippedDuplicates: Array<{ email: string; existingCode: string }>;
  deliveryNote?: string;
}> {
  const templates = await listCertificateTemplatesFromSupabase();
  const template = templates.find((t) => t.id === input.templateId);
  if (!template) throw new Error('Selected certificate template not found.');

  const event = input.eventId ? await getEventByIdSupabaseAction(input.eventId, actor) : null;
  if (input.eventId && !event) throw new Error('Selected event not found.');
  if (!canGenerateCertificatesForEvent(actor, event)) {
    throw new Error('Permission denied to generate certificates for this event.');
  }

  const supabase = await createSupabaseServerClient();
  const state = await loadSupabaseBuildXState(actor);
  const orgName =
    event?.organizationName ||
    event?.associationName ||
    state.settings.general.platformName ||
    'BuildX Institution';
  const resolvedEventName = event?.name ?? (input.eventName?.trim() || 'BuildX Institutional Program');
  const resolvedEventDate = event?.eventDate ?? (input.eventDate?.trim() || new Date().toISOString().slice(0, 10));
  const baseOrigin = (input.originBaseUrl || '').replace(/\/$/, '');
  const issueDateStr = new Date().toISOString().slice(0, 10);

  const [profilesRes, regRes, existingCerts] = await Promise.all([
    supabase.from('profiles').select('id, roll_number, student_registry_id'),
    supabase.from('student_registry').select('id, roll_number, college_email'),
    listCertificatesFromSupabase(actor, event ? { eventId: event.id } : undefined),
  ]);

  const regById = new Map((regRes.data ?? []).map((r) => [r.id, r]));
  const studentIdByEmail = new Map<string, string>();
  const studentIdByRoll = new Map<string, string>();
  for (const p of profilesRes.data ?? []) {
    if (p.roll_number) studentIdByRoll.set(p.roll_number.trim().toUpperCase(), p.id);
    const reg = p.student_registry_id ? regById.get(p.student_registry_id) : undefined;
    if (reg?.college_email) studentIdByEmail.set(reg.college_email.trim().toLowerCase(), p.id);
  }

  const candidates: Array<{
    studentId: string;
    registrationId?: string;
    name: string;
    email: string;
    rollNumber: string;
    departmentCode: string;
    category: CertificateCategory;
    customFields?: Record<string, string>;
  }> = [];

  if (input.source === 'event_registrations') {
    if (!event) throw new Error('Event is required.');
    const eligible = await getEligibleEventParticipantsSupabaseAction(event.id, actor);
    const idFilter = input.registrationIds?.length ? new Set(input.registrationIds) : null;
    for (const reg of eligible.participants) {
      if (idFilter && !idFilter.has(reg.id)) continue;
      const studentId =
        reg.studentId ||
        studentIdByEmail.get(reg.studentEmail.toLowerCase()) ||
        studentIdByRoll.get(reg.studentRollNumber.toUpperCase());
      if (!studentId) continue;
      candidates.push({
        studentId,
        registrationId: reg.id,
        name: reg.studentName,
        email: reg.studentEmail,
        rollNumber: reg.studentRollNumber,
        departmentCode: reg.departmentCode,
        category: reg.certificateCategory ?? input.category,
      });
    }
  } else {
    for (const rec of input.importedRecords ?? []) {
      if (!rec.email || !rec.name) continue;
      const studentId =
        studentIdByEmail.get(rec.email.trim().toLowerCase()) ||
        (rec.rollNumber ? studentIdByRoll.get(rec.rollNumber.trim().toUpperCase()) : undefined);
      if (!studentId) continue;
      candidates.push({
        studentId,
        name: rec.name,
        email: rec.email,
        rollNumber: rec.rollNumber || 'EXTERNAL',
        departmentCode: rec.department || 'GEN',
        category: (rec.certificateCategory as CertificateCategory) || input.category,
        customFields: rec.customFields,
      });
    }
  }

  const issued: CertificateRecord[] = [];
  const regenerated: CertificateRecord[] = [];
  const skippedDuplicates: Array<{ email: string; existingCode: string }> = [];

  for (const cand of candidates) {
    const existing = existingCerts.find(
      (c) =>
        c.validityStatus === 'Valid' &&
        c.recipientEmail.toLowerCase() === cand.email.toLowerCase() &&
        (!event || c.eventId === event.id),
    );

    if (existing && !input.regenerate) {
      skippedDuplicates.push({ email: cand.email, existingCode: existing.certificateCode });
      continue;
    }

    if (existing && input.regenerate) {
      await supabase.rpc('revoke_buildx_certificate', {
        p_certificate_id: existing.id,
        p_reason: 'Superseded by regenerated certificate.',
      });
    }

    const code = `BX-CERT-${new Date().getFullYear()}-${crypto.randomInt(100000, 999999)}`;
    const verificationUrl = `${baseOrigin}/verify/${encodeURIComponent(code)}`;
    const titleLabel =
      cand.category === 'Custom Certificate' && input.customCategoryLabel
        ? input.customCategoryLabel.trim()
        : cand.category;

    const previewRecord: CertificateRecord = {
      id: code,
      certificateCode: code,
      eventId: event?.id,
      eventName: resolvedEventName,
      eventDate: resolvedEventDate,
      templateId: template.id,
      templateName: template.name,
      category: cand.category,
      customCategoryLabel: input.customCategoryLabel?.trim(),
      registrationId: cand.registrationId,
      recipientName: cand.name,
      recipientEmail: cand.email,
      rollNumber: cand.rollNumber,
      departmentCode: cand.departmentCode,
      issuingOrganization: orgName,
      issueDate: issueDateStr,
      validityStatus: 'Valid',
      distributionStatus: 'Generated',
      verificationUrl,
      customFields: cand.customFields ?? {},
      createdByName: actor.name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const pdfBuffer = await generateCertificatePdfBuffer(template, buildCertRenderVars(previewRecord));
    const asset = await uploadObjectToSupabaseStorage({
      id: crypto.randomUUID(),
      bucket: SUPABASE_PRIVATE_BUCKET,
      assetKind: 'cert_pdf',
      fileName: `${code}.pdf`,
      mimeType: 'application/pdf',
      buffer: pdfBuffer,
      visibility: 'private',
      uploadedById: actor.id,
      entityId: event?.id,
    });

    const { data: certId, error: rpcErr } = await supabase.rpc('issue_buildx_certificate', {
      p_certificate_asset_id: asset.id,
      p_certificate_number: code,
      p_certificate_title: `${titleLabel} — ${resolvedEventName}`,
      p_certificate_url: verificationUrl,
      p_description: `${titleLabel} issued for ${resolvedEventName}`,
      p_issuing_organization: orgName,
      p_related_event_id: event?.id,
      p_student_id: cand.studentId,
    });

    if (rpcErr || !certId) {
      throw new Error(rpcErr?.message || `Failed to issue certificate for ${cand.email}.`);
    }

    const loaded = await getCertificateByIdSupabaseAction(certId);
    const createdRecord: CertificateRecord = loaded ?? {
      ...previewRecord,
      id: certId,
      pdfAttachmentId: asset.id,
    };

    if (existing && input.regenerate) {
      regenerated.push(createdRecord);
    } else {
      issued.push(createdRecord);
    }
  }

  let deliveryNote: string | undefined;
  const allGenerated = [...issued, ...regenerated];
  if (input.sendEmailNow && allGenerated.length > 0) {
    const sent = await sendCertificatesByIdsInSupabaseAction(
      allGenerated.map((c) => c.id),
      actor,
    );
    deliveryNote = sent.deliveryNote;
  }

  await appendBuildXNotificationAndAuditInSupabaseAction({
    actorUser: actor,
    activityAction: 'issued certificates',
    activityTarget: `${allGenerated.length} certificate(s) for ${resolvedEventName}`,
    audit: {
      action: 'Certificate Issued',
      summary: `Issued ${issued.length} and regenerated ${regenerated.length} certificates for "${resolvedEventName}".`,
      recipientsNotified: allGenerated.length,
    },
  });

  return { issued, regenerated, skippedDuplicates, deliveryNote };
}

export async function renderCertificatePdfByIdSupabaseAction(
  certId: string,
): Promise<{ cert: CertificateRecord; buffer: Buffer } | null> {
  const cert = await getCertificateByIdSupabaseAction(certId);
  if (!cert) return null;

  const templates = await listCertificateTemplatesFromSupabase();
  const template: CertificateTemplate = templates[0] ?? {
    id: cert.templateId,
    name: cert.templateName ?? 'BuildX Certificate Template',
    description: '',
    widthPt: 842,
    heightPt: 595,
    elements: [],
    createdByName: cert.createdByName,
    createdAt: cert.createdAt,
    updatedAt: cert.updatedAt,
  };

  const buffer = await generateCertificatePdfBuffer(template, buildCertRenderVars(cert));
  return { cert, buffer };
}

export async function buildCertificatesZipBufferSupabaseAction(
  certIds: string[],
  actor: UserAccount,
): Promise<{ zipBuffer: Buffer; fileCount: number }> {
  const visible = await listCertificatesFromSupabase(actor);
  const allowedSet = new Set(visible.map((c) => c.id));
  const entries: Array<{ fileName: string; data: Buffer }> = [];

  for (const id of certIds) {
    if (!allowedSet.has(id)) continue;
    const rendered = await renderCertificatePdfByIdSupabaseAction(id);
    if (!rendered) continue;
    entries.push({
      fileName: `${rendered.cert.certificateCode}-${rendered.cert.recipientName.replace(/[^a-zA-Z0-9._-]+/g, '_')}.pdf`,
      data: rendered.buffer,
    });
  }

  if (entries.length === 0) {
    throw new Error('No accessible certificates matched the ZIP download request.');
  }

  return {
    zipBuffer: buildZipArchive(entries),
    fileCount: entries.length,
  };
}

export async function sendCertificatesByIdsInSupabaseAction(
  certIds: string[],
  actor: UserAccount,
): Promise<{ updatedCount: number; deliveryNote: string }> {
  const supabase = await createSupabaseServerClient();
  const state = await loadSupabaseBuildXState(actor);
  const certs = await listCertificatesFromSupabase(actor);
  const targets = certs.filter((c) => certIds.includes(c.id));

  let updatedCount = 0;
  let deliveryNote = 'Queued for delivery';

  for (const cert of targets) {
    if (cert.validityStatus === 'Revoked') {
      throw new Error(`Cannot distribute revoked certificate ${cert.certificateCode}.`);
    }
    const rendered = await renderCertificatePdfByIdSupabaseAction(cert.id);
    const attachments = rendered
      ? [{ filename: `${cert.certificateCode}.pdf`, content: rendered.buffer, contentType: 'application/pdf' }]
      : undefined;

    const subject = `[Certificate Issued] ${cert.eventName} (${cert.certificateCode})`;
    const text = `Hello ${cert.recipientName},\n\nPlease find attached your personalized "${cert.category}" certificate for "${cert.eventName}".\n\nVerification Link: ${cert.verificationUrl}`;

    const res = await dispatchPersonalizedEmailItems(
      [
        {
          recipientName: cert.recipientName,
          recipientEmail: cert.recipientEmail,
          subject,
          text,
          attachments,
        },
      ],
      state.settings.email,
    );

    deliveryNote = res.note;
    updatedCount += 1;

    const isSent = res.outcomes[0]?.status === 'Sent';
    await enqueueEmailOutboxRows(supabase, [
      {
        toEmail: cert.recipientEmail,
        subject,
        textBody: text,
        status: isSent ? 'sent' : 'queued',
        sentAt: isSent ? new Date().toISOString() : null,
        createdBy: actor.id,
        payload: { certificate_id: cert.id, certificate_code: cert.certificateCode },
      },
    ]);
  }

  await appendBuildXNotificationAndAuditInSupabaseAction({
    actorUser: actor,
    activityAction: 'distributed certificates',
    activityTarget: `${updatedCount} PDF certificate(s)`,
    audit: {
      action: 'Email Sent',
      summary: `Distributed ${updatedCount} personalized PDF certificate(s). ${deliveryNote}`,
      recipientsNotified: updatedCount,
    },
  });

  return { updatedCount, deliveryNote };
}

export async function revokeCertificateByIdInSupabaseAction(
  certId: string,
  reason: string,
  actor: UserAccount,
): Promise<CertificateRecord> {
  if (!reason.trim()) throw new Error('A revocation reason is required.');
  const existing = await getCertificateByIdSupabaseAction(certId);
  if (!existing) throw new Error('Certificate not found.');
  const evt = existing.eventId ? await getEventByIdSupabaseAction(existing.eventId, actor) : null;
  if (!canGenerateCertificatesForEvent(actor, evt)) {
    throw new Error('Permission denied to revoke this certificate.');
  }

  const supabase = await createSupabaseServerClient();
  const { data: revokedOk, error } = await supabase.rpc('revoke_buildx_certificate', {
    p_certificate_id: certId,
    p_reason: reason.trim(),
  });
  if (error || !revokedOk) {
    throw new Error(error?.message || 'Revocation failed.');
  }

  const updated = await getCertificateByIdSupabaseAction(certId);
  if (!updated) throw new Error('Revocation succeeded but failed to reload certificate.');
  return updated;
}

export async function getPublicCertificateVerificationSupabaseAction(
  code: string,
): Promise<PublicCertificateVerification | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('verify_buildx_certificate', {
    p_verification_code: code.trim(),
  });
  if (error || !data || typeof data !== 'object' || Array.isArray(data)) {
    return null;
  }
  const obj = data as Record<string, unknown>;
  const isValid = obj.valid !== false && String(obj.status ?? 'issued').toLowerCase() !== 'revoked';

  return {
    certificateCode: String(obj.certificate_number ?? code.trim()),
    recipientName: String(obj.student_name ?? obj.recipient_name ?? 'Verified Recipient'),
    eventName: String(obj.certificate_title ?? obj.event_title ?? 'BuildX Event'),
    eventDate: String(obj.issued_at ?? new Date().toISOString()).slice(0, 10),
    category: inferCertificateCategory(String(obj.certificate_title ?? '')),
    issuingOrganization: String(obj.issuing_organization ?? 'BuildX SVCE'),
    issueDate: String(obj.issued_at ?? new Date().toISOString()).slice(0, 10),
    validityStatus: isValid ? 'Valid' : 'Revoked',
    revokedAt: typeof obj.revoked_at === 'string' ? obj.revoked_at : undefined,
    revocationReason: typeof obj.revocation_reason === 'string' ? obj.revocation_reason : undefined,
  };
}

export async function listCertificateDeliveriesSupabaseAction(
  certificateId: string,
): Promise<CertificateDeliveryLog[]> {
  return listCertificateDeliveriesFromSupabase(certificateId);
}
