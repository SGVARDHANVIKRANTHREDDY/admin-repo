import { countPhoneDigits, validatePhoneNumber } from '@/lib/analytics';
import type {
  OrganizationHierarchyTier,
  OrganizationLeadershipRole,
  OrganizationMember,
  OrganizationStatus,
} from '@/types/buildx';

export const ORGANIZATION_HIERARCHY_TIERS: readonly OrganizationHierarchyTier[] = [
  'President',
  'Vice President',
  'Core Member',
  'Executive',
  'Member',
] as const;

export const ORGANIZATION_LEADERSHIP_ROLES: readonly OrganizationLeadershipRole[] = [
  'Main Lead',
  'Co-Lead',
  'Domain Lead',
  'Executive Member',
] as const;

export const ORGANIZATION_LEAD_ROLES: readonly OrganizationLeadershipRole[] = [
  'Main Lead',
  'Co-Lead',
  'Domain Lead',
] as const;

export const EXECUTIVE_DESIGNATION_EXAMPLES: readonly string[] = [
  'Technical Executive',
  'Web Development Executive',
  'AI/ML Executive',
  'Cloud Computing Executive',
  'Design Executive',
  'Marketing Executive',
  'Public Relations Executive',
  'Event Management Executive',
  'Media Executive',
] as const;

export const ORGANIZATION_CATEGORIES: readonly string[] = [
  'Developer Community',
  'Cloud & AI Community',
  'Cloud & DevOps',
  'Competitive Coding',
  'Open Source',
  'Engineering Society',
  'Robotics & Hardware',
  'Design & Media',
  'Other',
] as const;

export const LEADERSHIP_ROLE_RANK: Record<OrganizationLeadershipRole, number> = {
  'Main Lead': 0,
  'Co-Lead': 1,
  'Domain Lead': 2,
  'Executive Member': 3,
};

export function mapHierarchyTierToLeadershipRole(
  tier?: OrganizationHierarchyTier | string | null,
): OrganizationLeadershipRole {
  if (tier === 'President' || tier === 'Main Lead') return 'Main Lead';
  if (tier === 'Vice President' || tier === 'Co-Lead') return 'Co-Lead';
  if (tier === 'Core Member' || tier === 'Domain Lead') return 'Domain Lead';
  return 'Executive Member';
}

export function mapLeadershipRoleToHierarchyTier(
  role?: OrganizationLeadershipRole | string | null,
): OrganizationHierarchyTier {
  if (role === 'Main Lead' || role === 'President') return 'President';
  if (role === 'Co-Lead' || role === 'Vice President') return 'Vice President';
  if (role === 'Domain Lead' || role === 'Core Member') return 'Core Member';
  return 'Executive';
}

export function sortMembersByHierarchy(
  members: OrganizationMember[],
): OrganizationMember[] {
  return [...members].sort((a, b) => {
    const roleA = a.leadershipRole ?? mapHierarchyTierToLeadershipRole(a.hierarchyTier);
    const roleB = b.leadershipRole ?? mapHierarchyTierToLeadershipRole(b.hierarchyTier);
    const rankDiff = (LEADERSHIP_ROLE_RANK[roleA] ?? 99) - (LEADERSHIP_ROLE_RANK[roleB] ?? 99);
    if (rankDiff !== 0) return rankDiff;
    return a.name.localeCompare(b.name);
  });
}

export function partitionOrganizationPeople(members: OrganizationMember[]): {
  orderedAll: OrganizationMember[];
  leads: OrganizationMember[];
  executives: OrganizationMember[];
  mainLead: OrganizationMember | null;
  coLead: OrganizationMember | null;
  domainLeads: OrganizationMember[];
} {
  const orderedAll = sortMembersByHierarchy(members);
  const resolvedRole = (m: OrganizationMember): OrganizationLeadershipRole =>
    m.leadershipRole ?? mapHierarchyTierToLeadershipRole(m.hierarchyTier);

  const mainLead = orderedAll.find((m) => resolvedRole(m) === 'Main Lead') ?? null;
  const coLead = orderedAll.find((m) => resolvedRole(m) === 'Co-Lead') ?? null;
  const domainLeads = orderedAll.filter((m) => resolvedRole(m) === 'Domain Lead');
  const leads = orderedAll.filter((m) => resolvedRole(m) !== 'Executive Member');
  const executives = orderedAll.filter((m) => resolvedRole(m) === 'Executive Member');

  return {
    orderedAll,
    leads,
    executives,
    mainLead,
    coLead,
    domainLeads,
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface OrganizationValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateOrganizationInput(input: {
  name: string;
  code: string;
  tagline?: string;
  description: string;
  category: string;
  departmentScope?: string;
  facultyAdvisor?: string;
  contactEmail: string;
  contactPhone: string;
  location?: string;
  foundedYear?: number;
  status?: OrganizationStatus;
}): OrganizationValidationResult {
  const errors: Record<string, string> = {};

  if (!input.name || input.name.trim().length < 2) {
    errors.name = 'Organization name must be at least 2 characters.';
  }
  const cleanCode = (input.code ?? '').trim().toUpperCase();
  if (!cleanCode || !/^[A-Z0-9-]{2,12}$/.test(cleanCode)) {
    errors.code = 'Short code must be 2–12 letters or digits (e.g. GDG, MLSC).';
  }
  if (!input.category || !input.category.trim()) {
    errors.category = 'Category is required.';
  }
  if (!input.description || input.description.trim().length < 10) {
    errors.description = 'Description must be at least 10 characters.';
  }
  if (!input.contactEmail || !EMAIL_REGEX.test(input.contactEmail.trim())) {
    errors.contactEmail = 'Enter a valid organization contact email.';
  }
  const contactPhoneError = validatePhoneNumber(input.contactPhone, { required: true });
  if (contactPhoneError) {
    errors.contactPhone = contactPhoneError;
  }
  if (input.foundedYear !== undefined) {
    const maxYear = new Date().getFullYear() + 1;
    if (
      !Number.isFinite(input.foundedYear) ||
      input.foundedYear < 1950 ||
      input.foundedYear > maxYear
    ) {
      errors.foundedYear = `Founded year must be between 1950 and ${maxYear}.`;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function isValidLinkedInUrl(raw?: string): boolean {
  const clean = (raw ?? '').trim();
  if (!clean) return true;
  try {
    const u = new URL(clean.startsWith('http') ? clean : `https://${clean}`);
    return u.hostname.toLowerCase().includes('linkedin.com');
  } catch {
    return false;
  }
}

export function validateOrganizationMemberInput(input: {
  name: string;
  email: string;
  phone?: string;
  leadershipRole?: OrganizationLeadershipRole;
  hierarchyTier?: string;
  roleTitle?: string;
  designation?: string;
  departmentCode: string;
  academicYear?: number;
  domainId?: string;
  domainName?: string;
  linkedinUrl?: string;
}): OrganizationValidationResult {
  const errors: Record<string, string> = {};

  if (!input.name || input.name.trim().length < 2) {
    errors.name = 'Full name is required (at least 2 characters).';
  }
  if (!input.email || !EMAIL_REGEX.test(input.email.trim())) {
    errors.email = 'Valid institutional email is required.';
  }
  const phone = (input.phone ?? '').trim();
  if (phone && countPhoneDigits(phone) < 7) {
    errors.phone = 'Enter a valid phone number (at least 7 digits).';
  }
  const effectiveRole =
    input.leadershipRole ?? mapHierarchyTierToLeadershipRole(input.hierarchyTier);
  if (
    !ORGANIZATION_LEADERSHIP_ROLES.includes(effectiveRole) &&
    !ORGANIZATION_HIERARCHY_TIERS.includes(
      input.hierarchyTier as OrganizationHierarchyTier,
    )
  ) {
    errors.leadershipRole = 'Select a valid leadership or executive role.';
  }
  const effectiveDesig = (input.designation ?? input.roleTitle ?? '').trim();
  if (!effectiveDesig || effectiveDesig.length < 2) {
    errors.designation = 'Designation or responsibility is required.';
  }
  if (!input.departmentCode || input.departmentCode.trim().length < 2) {
    errors.departmentCode = 'Department is required.';
  }
  if (
    input.academicYear !== undefined &&
    ![1, 2, 3, 4].includes(Number(input.academicYear))
  ) {
    errors.academicYear = 'Academic year must be between 1 and 4.';
  }
  if (!isValidLinkedInUrl(input.linkedinUrl)) {
    errors.linkedinUrl = 'Enter a valid LinkedIn profile URL (e.g. https://linkedin.com/in/username).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
