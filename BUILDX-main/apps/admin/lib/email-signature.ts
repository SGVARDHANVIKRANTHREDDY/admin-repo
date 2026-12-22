import 'server-only';

import { resolveCurrentSession } from '@/lib/auth';

const REGARDS = '(?:(?:best|warm|kind)\\s+|(?:thanks|thank you)\\s*(?:&|and)\\s*(?:(?:best|warm|kind)\\s+)?)?regards|sincerely|best wishes|warm wishes';
// A closing on its own line ("Thanks,"), or "Regards, Name" on one line.
const SIGN_OFF = new RegExp(
  `^\\s*(?:(?:${REGARDS}|thanks|thank you|cheers)\\s*,?|(?:${REGARDS})\\s*,\\s*[^,.:!?]{1,40})\\s*$`,
  'i',
);
// Lines after a closing that belong to the message, not to the signature.
const NOT_SIGNATURE = /^\s*(p\.?\s?s\b|note\b|attach|encl|https?:)|^.{61,}$/i;

/** Name of the signed-in staff member, or null for students and system jobs. */
export async function currentSignerName(): Promise<string | null> {
  try {
    const { user } = await resolveCurrentSession();
    return user && user.role !== 'student' ? user.name.trim() || null : null;
  } catch {
    return null;
  }
}

/** Replaces the closing sign-off block with the sender's own. Safe to apply twice. */
export function signEmail(text: string, name: string | null): string {
  if (!name) return text;
  const signature = ['Best regards,', name, 'Team BuildX'];
  const lines = text.trimEnd().split('\n');
  let start = -1;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (SIGN_OFF.test(lines[i] ?? '')) {
      start = i;
      break;
    }
  }
  if (start === -1) return [...lines, '', ...signature].join('\n');
  let end = start + 1;
  while (
    end < lines.length &&
    end <= start + 3 &&
    lines[end]?.trim() &&
    !NOT_SIGNATURE.test(lines[end] ?? '')
  )
    end += 1;
  return [...lines.slice(0, start), ...signature, ...lines.slice(end)].join('\n');
}
