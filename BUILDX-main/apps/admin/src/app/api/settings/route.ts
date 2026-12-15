import { NextRequest, NextResponse } from 'next/server';
import { validateSmtpSettingsInput } from '@/lib/analytics';
import { requireAuth } from '@/lib/api-guard';
import { updatePlatformSettingsSection } from '@/lib/server-store';
import type { PlatformSettings } from '@/types/buildx';

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true, allowedRoles: ['super_admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as {
      section?: keyof PlatformSettings;
      data?: PlatformSettings[keyof PlatformSettings];
      label?: string;
    };

    const section = body.section;
    if (
      !section ||
      !['general', 'notifications', 'email', 'security'].includes(section) ||
      !body.data
    ) {
      return NextResponse.json({ error: 'Invalid settings section.' }, { status: 400 });
    }

    let sanitizedData: PlatformSettings[keyof PlatformSettings];
    if (section === 'general') {
      const g = body.data as PlatformSettings['general'];
      const platformName = String(g.platformName ?? '').trim();
      const supportEmail = String(g.supportEmail ?? '').trim();
      if (!platformName) {
        return NextResponse.json({ errors: { platformName: 'Platform name is required.' } }, { status: 400 });
      }
      if (!supportEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
        return NextResponse.json({ errors: { supportEmail: 'Enter a valid support email.' } }, { status: 400 });
      }
      sanitizedData = {
        platformName,
        supportEmail,
        academicYear: String(g.academicYear ?? '2026-27').trim() || '2026-27',
        timezone: String(g.timezone ?? 'Asia/Kolkata').trim() || 'Asia/Kolkata',
        institutionAddress: String(g.institutionAddress ?? '').trim(),
      };
    } else if (section === 'notifications') {
      const n = body.data as PlatformSettings['notifications'];
      sanitizedData = {
        newSubmissions: Boolean(n.newSubmissions),
        approvalDecisions: Boolean(n.approvalDecisions),
        newRegistrations: Boolean(n.newRegistrations),
      };
    } else if (section === 'email') {
      const emailData = body.data as PlatformSettings['email'];
      const cleanedEmail = {
        smtpHost: String(emailData.smtpHost ?? '').trim(),
        port: Number(emailData.port ?? 0),
        senderName: String(emailData.senderName ?? '').trim(),
        senderEmail: String(emailData.senderEmail ?? '').trim(),
      };
      const validation = validateSmtpSettingsInput(cleanedEmail);
      if (!validation.valid) {
        return NextResponse.json({ errors: validation.errors }, { status: 400 });
      }
      sanitizedData = cleanedEmail;
    } else {
      const s = body.data as PlatformSettings['security'];
      const minLen = Number(s.minPasswordLength);
      const timeout = Number(s.sessionTimeoutMinutes);
      sanitizedData = {
        minPasswordLength: Number.isFinite(minLen) ? Math.min(32, Math.max(6, Math.round(minLen))) : 8,
        sessionTimeoutMinutes: Number.isFinite(timeout) ? Math.min(480, Math.max(5, Math.round(timeout))) : 60,
        requireTwoFactor: Boolean(s.requireTwoFactor),
        requireSpecialChars: Boolean(s.requireSpecialChars),
        lockAfterFailedAttempts: Boolean(s.lockAfterFailedAttempts),
      };
    }

    const label = String(body.label ?? `${section} Settings`).trim();
    const state = await updatePlatformSettingsSection(section, sanitizedData, label);
    return NextResponse.json({ state });
  } catch {
    return NextResponse.json({ error: 'Invalid settings payload.' }, { status: 400 });
  }
}
