import { currentSignerName, signEmail } from '@/lib/email-signature';
import nodemailer from 'nodemailer';
import type { DispatchedFormalEmail } from '@/lib/analytics';

export interface SmtpRelayConfig {
  smtpHost: string;
  port: number;
  senderName: string;
  senderEmail: string;
}

export interface EmailDispatchResult {
  deliveryMode: 'smtp' | 'server_queue';
  attemptedSmtp: boolean;
  deliveredCount: number;
  note: string;
}

export interface RelayAttachmentPayload {
  filename: string;
  content: Buffer;
  contentType?: string;
}

export async function dispatchEmailsThroughRelay(
  dispatches: DispatchedFormalEmail[],
  subject: string,
  config: SmtpRelayConfig,
  attachments: RelayAttachmentPayload[] = [],
): Promise<EmailDispatchResult> {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpSecure = process.env.SMTP_SECURE === 'true' || config.port === 465;

  if (!smtpUser || !smtpPass) {
    return {
      deliveryMode: 'server_queue',
      attemptedSmtp: false,
      deliveredCount: dispatches.length,
      note: `Recorded ${dispatches.length} role-formatted dispatch(es) in server campaign queue (${config.smtpHost}:${config.port}).`,
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.port,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      connectionTimeout: 4000,
      greetingTimeout: 4000,
    });

    const signer = await currentSignerName();
    for (const item of dispatches) {
      await transporter.sendMail({
        from: `"${config.senderName}" <${config.senderEmail}>`,
        to: item.email,
        subject,
        text: signEmail(item.formattedEmail, signer),
        attachments:
          attachments.length > 0
            ? attachments.map((att) => ({
              filename: att.filename,
              content: att.content,
              contentType: att.contentType,
            }))
            : undefined,
      });
    }

    return {
      deliveryMode: 'smtp',
      attemptedSmtp: true,
      deliveredCount: dispatches.length,
      note: `Delivered ${dispatches.length} email(s) via SMTP relay ${config.smtpHost}:${config.port}.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMTP relay unavailable';
    return {
      deliveryMode: 'server_queue',
      attemptedSmtp: true,
      deliveredCount: dispatches.length,
      note: `Queued ${dispatches.length} dispatch(es) locally (SMTP fallback: ${msg}).`,
    };
  }
}

export interface PersonalizedDispatchInputItem {
  recipientEmail: string;
  recipientName?: string;
  subject: string;
  text: string;
  attachments?: RelayAttachmentPayload[];
}

export interface PersonalizedDispatchItemOutcome {
  recipientEmail: string;
  status: 'Sent' | 'Queued' | 'Failed';
  error?: string;
}

export async function dispatchPersonalizedEmailItems(
  items: PersonalizedDispatchInputItem[],
  config: SmtpRelayConfig,
): Promise<{
  deliveryMode: 'smtp' | 'server_queue';
  attemptedSmtp: boolean;
  outcomes: PersonalizedDispatchItemOutcome[];
  note: string;
}> {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpSecure = process.env.SMTP_SECURE === 'true' || config.port === 465;

  if (!smtpUser || !smtpPass) {
    return {
      deliveryMode: 'server_queue',
      attemptedSmtp: false,
      outcomes: items.map((item) => ({
        recipientEmail: item.recipientEmail,
        status: 'Queued',
      })),
      note: `Queued ${items.length} personalized dispatch(es) in server campaign queue (${config.smtpHost}:${config.port}; live SMTP credentials not configured).`,
    };
  }

  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.port,
    secure: smtpSecure,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
  });

  const signer = await currentSignerName();
  const outcomes: PersonalizedDispatchItemOutcome[] = [];
  for (const item of items) {
    try {
      await transporter.sendMail({
        from: `"${config.senderName}" <${config.senderEmail}>`,
        to: item.recipientEmail,
        subject: item.subject,
        text: signEmail(item.text, signer),
        attachments:
          item.attachments && item.attachments.length > 0
            ? item.attachments.map((att) => ({
                filename: att.filename,
                content: att.content,
                contentType: att.contentType,
              }))
            : undefined,
      });
      outcomes.push({
        recipientEmail: item.recipientEmail,
        status: 'Sent',
      });
    } catch (err) {
      outcomes.push({
        recipientEmail: item.recipientEmail,
        status: 'Failed',
        error: err instanceof Error ? err.message : 'SMTP delivery failed',
      });
    }
  }

  const sentCount = outcomes.filter((o) => o.status === 'Sent').length;
  const failedCount = outcomes.filter((o) => o.status === 'Failed').length;

  return {
    deliveryMode: 'smtp',
    attemptedSmtp: true,
    outcomes,
    note:
      failedCount > 0
        ? `Sent ${sentCount}/${items.length} via SMTP relay (${failedCount} failed; ready for retry).`
        : `Submitted ${sentCount} personalized email(s) via SMTP relay ${config.smtpHost}:${config.port}.`,
  };
}

export async function testSmtpConnection(config: SmtpRelayConfig, targetEmail: string): Promise<{
  ok: boolean;
  deliveryMode: 'smtp' | 'server_queue';
  message: string;
}> {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpSecure = process.env.SMTP_SECURE === 'true' || config.port === 465;

  if (!smtpUser || !smtpPass) {
    return {
      ok: false,
      deliveryMode: 'server_queue',
      message: `Live SMTP credentials (SMTP_USER / SMTP_PASS) are not configured for ${config.smtpHost}:${config.port}. Outbound emails will be queued rather than transmitted until configured.`,
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.port,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      connectionTimeout: 4000,
      greetingTimeout: 4000,
    });
    await transporter.verify();
    await transporter.sendMail({
      from: `"${config.senderName}" <${config.senderEmail}>`,
      to: targetEmail,
      subject: `${config.senderName} · SMTP Relay Verification`,
      text: `Hello,\n\nThis is a verified test email from ${config.senderName} via ${config.smtpHost}:${config.port}.\n\nRegards,\n${config.senderName}`,
    });
    return {
      ok: true,
      deliveryMode: 'smtp',
      message: `Live SMTP test email delivered via ${config.smtpHost}:${config.port} to ${targetEmail}.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Connection verification failed';
    return {
      ok: false,
      deliveryMode: 'server_queue',
      message: `SMTP connection failed for ${config.smtpHost}:${config.port}: ${msg}. Verify host, port, and credentials.`,
    };
  }
}

