import 'server-only';

import {
  buildCertificatesZipBufferSupabaseAction,
  bulkGenerateCertificatesInSupabaseAction,
  createCertificateTemplateInSupabaseAction,
  deleteCertificateTemplateInSupabaseAction,
  getEligibleEventParticipantsSupabaseAction,
  getPublicCertificateVerificationSupabaseAction,
  listCertificateDeliveriesSupabaseAction,
  renderCertificatePdfByIdSupabaseAction,
  revokeCertificateByIdInSupabaseAction,
  sendCertificatesByIdsInSupabaseAction,
  updateCertificateTemplateInSupabaseAction,
} from '@/lib/actions/supabase-certificates';
import {
  listCertificatesFromSupabase,
  listCertificateTemplatesFromSupabase,
} from '@/lib/queries/certificates';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import type {
  CertificateCategory,
  CertificateDeliveryLog,
  CertificateDistributionStatus,
  CertificateRecord,
  CertificateTemplate,
  CertificateTemplateElement,
  EventRecord,
  ImportMappedRecord,
  PublicCertificateVerification,
  UserAccount,
} from '@/types/buildx';

export interface BulkGenerateCertificatesInput {
  eventId?: string;
  eventName?: string;
  eventDate?: string;
  templateId: string;
  category: CertificateCategory;
  customCategoryLabel?: string;
  source: 'event_registrations' | 'spreadsheet_import';
  registrationIds?: string[];
  importedRecords?: ImportMappedRecord[];
  regenerate?: boolean;
  sendEmailNow?: boolean;
  originBaseUrl?: string;
}

export async function listCertificateTemplates(): Promise<CertificateTemplate[]> {
  return listCertificateTemplatesFromSupabase();
}

export async function getCertificateTemplateById(
  id: string,
): Promise<CertificateTemplate | null> {
  const all = await listCertificateTemplatesFromSupabase();
  return all.find((t) => t.id === id) ?? null;
}

export async function createCertificateTemplate(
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
  return createCertificateTemplateInSupabaseAction(input, actor);
}

export async function updateCertificateTemplate(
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
  return updateCertificateTemplateInSupabaseAction(id, patch, actor);
}

export async function deleteCertificateTemplate(
  id: string,
  actor: UserAccount,
): Promise<boolean> {
  return deleteCertificateTemplateInSupabaseAction(id, actor);
}

export async function getEligibleEventParticipants(
  eventId: string,
  actor: UserAccount,
  filters?: {
    department?: string;
    certificateCategory?: string;
    onlyMissingCertificate?: boolean;
  },
) {
  return getEligibleEventParticipantsSupabaseAction(eventId, actor, filters);
}

export async function listCertificatesForUser(
  user: UserAccount,
  eventId?: string,
): Promise<CertificateRecord[]> {
  return listCertificatesFromSupabase(user, eventId ? { eventId } : undefined);
}

import { getCertificateByIdSupabaseAction } from '@/lib/actions/supabase-certificates';

export async function getCertificateById(id: string): Promise<CertificateRecord | null> {
  return getCertificateByIdSupabaseAction(id);
}

export async function listDeliveryLogsForCertificate(
  certificateId: string,
): Promise<CertificateDeliveryLog[]> {
  return listCertificateDeliveriesSupabaseAction(certificateId);
}

export async function getPublicCertificateVerification(
  code: string,
): Promise<PublicCertificateVerification | null> {
  return getPublicCertificateVerificationSupabaseAction(code);
}

export async function bulkGenerateCertificates(
  input: BulkGenerateCertificatesInput,
  actor: UserAccount,
) {
  return bulkGenerateCertificatesInSupabaseAction(input, actor);
}

export async function renderCertificatePdfById(certificateId: string) {
  return renderCertificatePdfByIdSupabaseAction(certificateId);
}

export async function buildCertificatesZipBuffer(
  certificateIds: string[],
  actor: UserAccount,
): Promise<{ zipBuffer: Buffer; fileCount: number }> {
  return buildCertificatesZipBufferSupabaseAction(certificateIds, actor);
}

export async function sendCertificatesByIds(
  certificateIds: string[],
  actor: UserAccount,
): Promise<{ updatedCount: number; deliveryNote: string }> {
  return sendCertificatesByIdsInSupabaseAction(certificateIds, actor);
}

export async function revokeCertificateById(
  certificateId: string,
  reason: string,
  actor: UserAccount,
): Promise<CertificateRecord> {
  return revokeCertificateByIdInSupabaseAction(certificateId, reason, actor);
}
