import {
  certificateHash,
  generateCertificateCode,
  qrDataUrl,
  verifyUrl,
  type CertificateField,
} from "@buildx/certificates";
import { renderCertificatePdf } from "@buildx/certificates/render";
import type { AdminClient } from "@buildx/db/admin";
import { putObject } from "@buildx/storage";
import { z } from "zod";
import { log } from "../log";

/** Mirrors CertificateJob in apps/admin/src/app/(console)/certificates/actions.ts. */
export const certificateJobSchema = z.object({
  templateId: z.uuid(),
  title: z.string().min(1),
  recipientId: z.uuid(),
  eventId: z.uuid().nullable(),
  projectId: z.uuid().nullable(),
  identityId: z.uuid().nullable(),
  attachPdf: z.boolean(),
  issuedBy: z.uuid(),
});
export type CertificateJob = z.infer<typeof certificateJobSchema>;

type Config = { siteUrl: string; appUrl: string; hashSecret: string };

/** Generate one certificate: dedupe → code + hash → PDF → R2 → row → notification (+ email via outbox). */
export async function issueCertificate(db: AdminClient, cfg: Config, job: CertificateJob) {
  // Idempotency: pgmq is at-least-once, so a redelivered message must not create a duplicate.
  let dupe = db
    .from("certificates")
    .select("id, code")
    .eq("recipient_id", job.recipientId)
    .eq("template_id", job.templateId)
    .eq("title", job.title)
    .eq("status", "valid");
  dupe = job.eventId ? dupe.eq("event_id", job.eventId) : dupe.is("event_id", null);
  const { data: existing } = await dupe.maybeSingle();
  if (existing) return { code: existing.code, duplicate: true };

  const [{ data: template }, { data: recipient }] = await Promise.all([
    db
      .from("certificate_templates")
      .select("width, height, background_url, fields")
      .eq("id", job.templateId)
      .single(),
    db.from("profiles").select("id, full_name, email").eq("id", job.recipientId).single(),
  ]);
  if (!template || !recipient) throw new Error("Template or recipient not found");

  const code = generateCertificateCode();
  const issuedAt = new Date().toISOString();
  const recipientName = recipient.full_name ?? recipient.email;
  const url = verifyUrl(cfg.siteUrl, code);
  const hash = await certificateHash(cfg.hashSecret, {
    code,
    recipientId: recipient.id,
    title: job.title,
    issuedAt,
  });
  const pdf = await renderCertificatePdf(
    {
      width: template.width,
      height: template.height,
      backgroundUrl: template.background_url,
      fields: template.fields as CertificateField[],
    },
    {
      code,
      recipientName,
      title: job.title,
      issuedOn: new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(new Date(issuedAt)),
      verifyUrl: url,
      qrDataUrl: await qrDataUrl(url),
    },
  );
  const pdfKey = `certificatePdf/${recipient.id}/${code}.pdf`;
  await putObject("private", pdfKey, new Uint8Array(pdf), "application/pdf");

  const { data: cert, error } = await db
    .from("certificates")
    .insert({
      code,
      template_id: job.templateId,
      recipient_id: recipient.id,
      recipient_name: recipientName,
      title: job.title,
      event_id: job.eventId,
      project_id: job.projectId,
      hash,
      pdf_key: pdfKey,
      issued_by: job.issuedBy,
      issued_at: issuedAt,
    })
    .select("id")
    .single();
  if (error) throw error;

  // In-app notification + email (respecting preferences) through the outbox.
  await db.rpc("enqueue_notification", {
    p_user_id: recipient.id,
    p_type: "certificate.issued",
    p_title: `New certificate: ${job.title}`,
    p_href: "/certificates",
    p_data: { certificateId: cert.id, code },
    p_email_template: "certificate-issued",
    p_email_props: {
      certificateTitle: job.title,
      code,
      downloadUrl: `${cfg.appUrl}/certificates`,
      verifyUrl: url,
    },
    p_dedupe_key: `certificate:${code}`,
  });
  // TODO(platform): honour job.attachPdf (attach a signed URL in the outbox payload) and job.identityId.
  return { code, duplicate: false };
}

/** Consume the `certificates` pgmq queue. Messages are archived only after success. */
export async function consumeCertificates(db: AdminClient, cfg: Config, batchSize = 10) {
  const { data: msgs, error } = await db.rpc("queue_read", {
    p_queue: "certificates",
    p_vt: 120,
    p_qty: batchSize,
  });
  if (error) throw error;
  let issued = 0;
  let failed = 0;
  for (const m of msgs ?? []) {
    const parsed = certificateJobSchema.safeParse(m.message);
    if (!parsed.success) {
      log("error", "invalid certificate job; archiving", {
        msgId: m.msg_id,
        error: parsed.error.message,
      });
      await db.rpc("queue_archive", { p_queue: "certificates", p_msg_id: m.msg_id });
      failed++;
      continue;
    }
    try {
      await issueCertificate(db, cfg, parsed.data);
      await db.rpc("queue_archive", { p_queue: "certificates", p_msg_id: m.msg_id });
      issued++;
    } catch (e) {
      failed++;
      // Not archived → becomes visible again after the 120s visibility timeout. Dead-letter after 5 reads.
      if (m.read_ct >= 5) {
        log("error", "certificate job dead-lettered", { msgId: m.msg_id, error: String(e) });
        await db.rpc("queue_archive", { p_queue: "certificates", p_msg_id: m.msg_id });
      } else {
        log("warn", "certificate job failed; will retry", {
          msgId: m.msg_id,
          readCount: m.read_ct,
          error: String(e),
        });
      }
    }
  }
  return { read: msgs?.length ?? 0, issued, failed };
}
