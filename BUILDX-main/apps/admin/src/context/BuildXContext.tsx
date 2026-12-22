'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { BulkEmailRecipient } from '@/lib/analytics';
import { EMPTY_BUILDX_STATE } from '@/lib/config/platform';
import type {
  AccountStatus,
  BuildXState,
  Department,
  EmailAttachmentMeta,
  EmailTemplate,
  EmailTemplateCategory,
  MailMessage,
  MailRecipientRef,
  PlatformSettings,
  Principal,
  ProjectStatus,
  ProjectSubmission,
  RoleId,
  Student,
  TicketRecord,
  UserAccount,
} from '@/types/buildx';

export type PagePaletteKey =
  | 'dashboard'
  | 'students'
  | 'departments'
  | 'principals'
  | 'projects'
  | 'reports'
  | 'logs'
  | 'email'
  | 'tickets'
  | 'organizations'
  | 'events'
  | 'settings';

export function getPageKeyFromRoute(route: string): PagePaletteKey {
  if (route === '/students') return 'students';
  if (route === '/departments') return 'departments';
  if (route === '/principals') return 'principals';
  if (
    route === '/projects' ||
    route.startsWith('/projects/') ||
    route === '/approvals' ||
    route.startsWith('/approvals/')
  ) {
    return 'projects';
  }
  if (route === '/reports') return 'reports';
  if (route === '/logs' || route === '/audit') return 'logs';
  if (
    route === '/email' ||
    route.startsWith('/email/') ||
    route === '/inbox' ||
    route.startsWith('/inbox/') ||
    route === '/broadcasts'
  ) {
    return 'email';
  }
  if (route === '/tickets' || route.startsWith('/tickets/')) return 'tickets';
  if (route === '/organizations' || route.startsWith('/organizations/')) {
    return 'organizations';
  }
  if (route === '/events' || route.startsWith('/events/') || route === '/certificates') {
    return 'events';
  }
  if (route === '/settings' || route === '/roles' || route === '/integrations') return 'settings';
  return 'dashboard';
}

export interface ToastMessage {
  id: string;
  message: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}

interface ApiStateResponse {
  ok?: boolean;
  state?: BuildXState;
  error?: string;
  errors?: Record<string, string>;
  signedOut?: boolean;
  authState?: 'authenticated' | 'signed_out' | 'missing_profile' | 'inactive_profile';
  authEmail?: string;
  platformName?: string;
  hasCustomPassword?: boolean;
  deliveryNote?: string;
  recipientsCount?: number;
  message?: string | MailMessage;
  draft?: MailMessage;
  template?: EmailTemplate;
  user?: UserAccount;
  project?: ProjectSubmission;
  linkedTicket?: TicketRecord;
}

interface BuildXContextValue {
  state: BuildXState;
  route: string;
  activePageKey: PagePaletteKey;
  navigate: (path: string) => void;
  showToast: (message: string, variant?: ToastMessage['variant']) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  docsModalOpen: boolean;
  setDocsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  mobileNavOpen: boolean;
  setMobileNavOpen: React.Dispatch<React.SetStateAction<boolean>>;
  pendingCreateModal: 'student' | null;
  setPendingCreateModal: React.Dispatch<React.SetStateAction<'student' | null>>;
  refreshState: () => Promise<void>;
  // Student operations
  addStudent: (input: Omit<Student, 'id' | 'joinedDate' | 'projectsCount'>) => Promise<boolean>;
  updateStudent: (id: string, patch: Partial<Student>) => Promise<boolean>;
  setStudentStatus: (id: string, status: AccountStatus) => Promise<boolean>;
  bulkUpdateStudentStatus: (ids: string[], status: AccountStatus) => Promise<boolean>;
  deleteStudents: (ids: string[]) => Promise<boolean>;
  // Department operations
  addDepartment: (input: Omit<Department, 'id'>) => Promise<boolean>;
  updateDepartment: (id: string, patch: Partial<Department>) => Promise<boolean>;
  assignHod: (id: string, hodName: string, hodEmail: string) => Promise<boolean>;
  toggleDepartmentStatus: (id: string) => Promise<boolean>;
  // Principal operations
  addPrincipal: (input: Omit<Principal, 'id' | 'joinedDate'>) => Promise<boolean>;
  updatePrincipal: (id: string, patch: Partial<Principal>) => Promise<boolean>;
  togglePrincipalActive: (id: string) => Promise<boolean>;
  sendPrincipalPasswordReset: (id: string, email: string) => Promise<boolean>;
  deletePrincipal: (id: string) => Promise<boolean>;
  // Project operations
  updateProjectStatus: (
    id: string,
    status: ProjectStatus,
    note?: string,
    emailOverride?: { subject?: string; body?: string; templateId?: string },
  ) => Promise<boolean>;
  addProjectComment: (projectId: string, text: string) => Promise<boolean>;
  createProjectSubmission: (input: {
    title: string;
    category: string;
    departmentCode: string;
    supervisor?: string;
    abstract: string;
    documentName?: string;
    documentSummary?: string;
  }) => Promise<{ ok: boolean; project?: ProjectSubmission; linkedTicket?: TicketRecord }>;
  submitProjectRevision: (
    projectId: string,
    input: {
      documentName: string;
      documentSummary: string;
      revisionNote: string;
    },
  ) => Promise<{ ok: boolean; linkedTicket?: TicketRecord }>;
  // Settings & Email
  updateSettings: <K extends keyof PlatformSettings>(
    section: K,
    data: PlatformSettings[K],
    label: string,
  ) => Promise<boolean>;
  sendBulkEmail: (input: {
    subject: string;
    body: string;
    audienceSummary: string;
    recipients: BulkEmailRecipient[];
    invalidEmails?: string[];
    attachments?: EmailAttachmentMeta[];
  }) => Promise<boolean>;
  createEmailTemplate: (input: {
    title: string;
    category: EmailTemplateCategory;
    description: string;
    subject: string;
    body: string;
  }) => Promise<{ ok: boolean; template?: EmailTemplate; errors?: Record<string, string> }>;
  deleteEmailTemplate: (id: string) => Promise<boolean>;
  testSmtpSettings: (config: PlatformSettings['email']) => Promise<boolean>;
  mutateMail: (
    id: string,
    action:
      | 'mark_read'
      | 'mark_unread'
      | 'toggle_star'
      | 'move_to_trash'
      | 'restore'
      | 'delete_forever',
  ) => Promise<boolean>;
  bulkMutateMail: (
    ids: string[],
    action:
      | 'mark_read'
      | 'mark_unread'
      | 'star'
      | 'unstar'
      | 'move_to_trash'
      | 'restore'
      | 'delete_forever'
      | 'empty_trash',
  ) => Promise<boolean>;
  sendMailCompose: (input: {
    draftId?: string;
    to: MailRecipientRef[];
    invalidEmails?: string[];
    subject: string;
    body: string;
    inReplyToId?: string;
    category?: string;
    projectCode?: string;
    attachments?: EmailAttachmentMeta[];
  }) => Promise<{ ok: boolean; message?: MailMessage; errors?: Record<string, string> }>;
  saveMailDraft: (input: {
    draftId?: string;
    to: MailRecipientRef[];
    invalidEmails?: string[];
    subject: string;
    body: string;
    projectCode?: string;
    attachments?: EmailAttachmentMeta[];
  }) => Promise<{ ok: boolean; draft?: MailMessage; errors?: Record<string, string> }>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  setActiveRolePreview: (roleId: RoleId) => Promise<void>;
  resetWorkspaceData: () => Promise<void>;
  isSignedOut: boolean;
  authSessionState: 'authenticated' | 'signed_out' | 'missing_profile' | 'inactive_profile';
  pendingAuthEmail?: string;
  signOut: () => Promise<void>;
  resumeSession: (
    password?: string,
    identifier?: string,
  ) => Promise<{ ok: boolean; error?: string; authState?: string; authEmail?: string }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message?: string; error?: string }>;
  changePassword: (newPassword: string, confirmPassword: string) => Promise<boolean>;
}

const BuildXContext = createContext<BuildXContextValue | null>(null);

function normalizeRoute(pathname: string | null): string {
  if (!pathname || pathname === '/') return '/';
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') || '/' : pathname;
}

export function BuildXProvider({
  initialState,
  initialSignedOut = false,
  initialAuthState,
  initialAuthEmail,
  children,
}: {
  initialState?: BuildXState;
  initialSignedOut?: boolean;
  initialAuthState?: 'authenticated' | 'signed_out' | 'missing_profile' | 'inactive_profile';
  initialAuthEmail?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const route = normalizeRoute(pathname);
  const [state, setState] = useState<BuildXState>(initialState ?? EMPTY_BUILDX_STATE);
  const [isSignedOut, setIsSignedOut] = useState<boolean>(initialSignedOut);
  const [authSessionState, setAuthSessionState] = useState<
    'authenticated' | 'signed_out' | 'missing_profile' | 'inactive_profile'
  >(initialAuthState ?? (initialSignedOut ? 'signed_out' : 'authenticated'));
  const [pendingAuthEmail, setPendingAuthEmail] = useState<string | undefined>(initialAuthEmail);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [docsModalOpen, setDocsModalOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [pendingCreateModal, setPendingCreateModal] = useState<'student' | null>(null);

  const activePageKey = useMemo(() => getPageKeyFromRoute(route), [route]);

  const showToast = useCallback(
    (message: string, variant: ToastMessage['variant'] = 'success') => {
      if (variant === 'error') toast.error(message);
      else if (variant === 'warning') toast.warning(message);
      else if (variant === 'info') toast.info(message);
      else toast.success(message);
    },
    [],
  );

  const navigate = useCallback(
    (path: string) => {
      const normalized = normalizeRoute(path);
      setMobileNavOpen(false);
      router.push(normalized);
    },
    [router],
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-page', activePageKey);
  }, [activePageKey]);

  useEffect(() => {
    const routeTitles: Record<string, string> = {
      '/': `${state.settings.general.platformName} Admin Console`,
      '/students': `Students & Accounts · ${state.settings.general.platformName} Admin`,
      '/departments': `Departments & HODs · ${state.settings.general.platformName} Admin`,
      '/principals': `Principal Accounts · ${state.settings.general.platformName} Admin`,
      '/projects': `Project Approvals · ${state.settings.general.platformName} Admin`,
      '/reports': `Reports & Analytics · ${state.settings.general.platformName} Admin`,
      '/logs': `Audit Logs · ${state.settings.general.platformName} Admin`,
      '/email': `Email Management · ${state.settings.general.platformName} Admin`,
      '/tickets': `Ticket Management · ${state.settings.general.platformName} Admin`,
      '/organizations': `Organizations · ${state.settings.general.platformName} Admin`,
      '/events': `Event Management · ${state.settings.general.platformName} Admin`,
      '/settings': `Platform Settings · ${state.settings.general.platformName} Admin`,
    };
    document.title = route.startsWith('/projects/')
      ? `Project Review · ${state.settings.general.platformName} Admin`
      : route.startsWith('/tickets/')
        ? `Ticket Detail · ${state.settings.general.platformName} Admin`
        : route.startsWith('/organizations/')
          ? `Organization · ${state.settings.general.platformName} Admin`
          : route.startsWith('/events/')
            ? `Event Management · ${state.settings.general.platformName} Admin`
            : routeTitles[route] ?? `${state.settings.general.platformName} Admin Console`;
  }, [route, state.settings.general.platformName]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as ApiStateResponse;
      if (data.signedOut) {
        setIsSignedOut(true);
        setAuthSessionState(data.authState ?? 'signed_out');
        setPendingAuthEmail(data.authEmail);
        return;
      }
      if (data.state) {
        setIsSignedOut(false);
        setAuthSessionState('authenticated');
        setPendingAuthEmail(undefined);
        setState(data.state);
      }
    } catch {
      // Ignore transient network aborts during navigation or server restarts
    }
  }, []);

  const mutateApi = useCallback(
    async (
      url: string,
      method: 'POST' | 'PATCH' | 'DELETE',
      body?: unknown,
    ): Promise<ApiStateResponse | null> => {
      try {
        const res = await fetch(url, {
          method,
          headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const data = (await res.json()) as ApiStateResponse;
        if (!res.ok) {
          if (res.status === 401) {
            setIsSignedOut(true);
          }
          const firstFieldErr = data.errors ? Object.values(data.errors)[0] : undefined;
          showToast(data.error ?? firstFieldErr ?? 'Operation failed.', 'error');
          return null;
        }
        if (data.state) {
          setState(data.state);
        }
        return data;
      } catch {
        showToast('Network error communicating with Next.js backend.', 'error');
        return null;
      }
    },
    [showToast],
  );

  const addStudent = useCallback(
    async (input: Omit<Student, 'id' | 'joinedDate' | 'projectsCount'>) => {
      const data = await mutateApi('/api/students', 'POST', input);
      if (!data) return false;
      showToast(`Student ${input.name} added to ${input.departmentCode}.`);
      return true;
    },
    [mutateApi, showToast],
  );

  const updateStudent = useCallback(
    async (id: string, patch: Partial<Student>) => {
      const data = await mutateApi(`/api/students/${encodeURIComponent(id)}`, 'PATCH', patch);
      if (!data) return false;
      showToast('Student account updated.');
      return true;
    },
    [mutateApi, showToast],
  );

  const setStudentStatus = useCallback(
    async (id: string, status: AccountStatus) => {
      const data = await mutateApi(`/api/students/${encodeURIComponent(id)}`, 'PATCH', {
        status,
      });
      if (!data) return false;
      showToast(`Account status changed to ${status}.`);
      return true;
    },
    [mutateApi, showToast],
  );

  const bulkUpdateStudentStatus = useCallback(
    async (ids: string[], status: AccountStatus) => {
      const data = await mutateApi('/api/students/bulk', 'POST', {
        ids,
        action: 'status',
        status,
      });
      if (!data) return false;
      showToast(`Updated ${ids.length} student account(s) to ${status}.`);
      return true;
    },
    [mutateApi, showToast],
  );

  const deleteStudents = useCallback(
    async (ids: string[]) => {
      const data = await mutateApi('/api/students/bulk', 'POST', {
        ids,
        action: 'delete',
      });
      if (!data) return false;
      showToast(`Removed ${ids.length} student account(s).`, 'info');
      return true;
    },
    [mutateApi, showToast],
  );

  const addDepartment = useCallback(
    async (input: Omit<Department, 'id'>) => {
      const data = await mutateApi('/api/departments', 'POST', input);
      if (!data) return false;
      showToast(`Department ${input.name} created.`);
      return true;
    },
    [mutateApi, showToast],
  );

  const updateDepartment = useCallback(
    async (id: string, patch: Partial<Department>) => {
      const data = await mutateApi(`/api/departments/${encodeURIComponent(id)}`, 'PATCH', {
        mode: 'patch',
        patch,
      });
      if (!data) return false;
      showToast('Department details saved.');
      return true;
    },
    [mutateApi, showToast],
  );

  const assignHod = useCallback(
    async (id: string, hodName: string, hodEmail: string) => {
      const data = await mutateApi(`/api/departments/${encodeURIComponent(id)}`, 'PATCH', {
        mode: 'assign_hod',
        hodName,
        hodEmail,
      });
      if (!data) return false;
      showToast(`Assigned ${hodName} as Head of Department.`);
      return true;
    },
    [mutateApi, showToast],
  );

  const toggleDepartmentStatus = useCallback(
    async (id: string) => {
      const data = await mutateApi(`/api/departments/${encodeURIComponent(id)}`, 'PATCH', {
        mode: 'toggle_status',
      });
      if (!data) return false;
      showToast('Department status updated.');
      return true;
    },
    [mutateApi, showToast],
  );

  const addPrincipal = useCallback(
    async (input: Omit<Principal, 'id' | 'joinedDate'>) => {
      const data = await mutateApi('/api/principals', 'POST', input);
      if (!data) return false;
      showToast(`Principal account provisioned for ${input.name}.`);
      return true;
    },
    [mutateApi, showToast],
  );

  const updatePrincipal = useCallback(
    async (id: string, patch: Partial<Principal>) => {
      const data = await mutateApi(`/api/principals/${encodeURIComponent(id)}`, 'PATCH', {
        mode: 'patch',
        patch,
      });
      if (!data) return false;
      showToast('Principal account updated.');
      return true;
    },
    [mutateApi, showToast],
  );

  const togglePrincipalActive = useCallback(
    async (id: string) => {
      const data = await mutateApi(`/api/principals/${encodeURIComponent(id)}`, 'PATCH', {
        mode: 'toggle_active',
      });
      if (!data) return false;
      showToast('Principal access updated.');
      return true;
    },
    [mutateApi, showToast],
  );

  const sendPrincipalPasswordReset = useCallback(
    async (id: string, email: string) => {
      const data = await mutateApi(`/api/principals/${encodeURIComponent(id)}`, 'PATCH', {
        mode: 'password_reset',
      });
      if (!data) return false;
      showToast(`Password reset link sent to ${email}.`, 'info');
      return true;
    },
    [mutateApi, showToast],
  );

  const deletePrincipal = useCallback(
    async (id: string) => {
      const data = await mutateApi(`/api/principals/${encodeURIComponent(id)}`, 'DELETE');
      if (!data) return false;
      showToast('Principal account removed.', 'info');
      return true;
    },
    [mutateApi, showToast],
  );

  const updateProjectStatus = useCallback(
    async (
      id: string,
      status: ProjectStatus,
      note?: string,
      emailOverride?: { subject?: string; body?: string; templateId?: string },
    ) => {
      const data = await mutateApi(`/api/projects/${encodeURIComponent(id)}/decision`, 'POST', {
        status,
        note,
        emailSubject: emailOverride?.subject,
        emailBody: emailOverride?.body,
        templateId: emailOverride?.templateId,
      });
      if (!data) return false;
      const count = data.recipientsCount ?? 0;
      showToast(
        count > 0
          ? `Project updated to ${status} and emailed ${count} recipient(s).`
          : `Project marked as ${status}.`,
      );
      return true;
    },
    [mutateApi, showToast],
  );

  const addProjectComment = useCallback(
    async (projectId: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return false;
      const data = await mutateApi(
        `/api/projects/${encodeURIComponent(projectId)}/comments`,
        'POST',
        { text: trimmed },
      );
      if (!data) return false;
      showToast('Review comment posted.');
      return true;
    },
    [mutateApi, showToast],
  );

  const createProjectSubmission = useCallback(
    async (input: {
      title: string;
      category: string;
      departmentCode: string;
      supervisor?: string;
      abstract: string;
      documentName?: string;
      documentSummary?: string;
    }) => {
      const data = await mutateApi('/api/projects', 'POST', input);
      if (!data) return { ok: false };
      showToast(
        data.linkedTicket
          ? `Project submitted and linked ticket ${data.linkedTicket.ticketNumber} created.`
          : 'Project submitted.',
      );
      return {
        ok: true,
        project: data.project,
        linkedTicket: data.linkedTicket,
      };
    },
    [mutateApi, showToast],
  );

  const submitProjectRevision = useCallback(
    async (
      projectId: string,
      input: {
        documentName: string;
        documentSummary: string;
        revisionNote: string;
      },
    ) => {
      const data = await mutateApi(
        `/api/projects/${encodeURIComponent(projectId)}/revise`,
        'POST',
        input,
      );
      if (!data) return { ok: false };
      showToast(
        data.linkedTicket
          ? `Revision uploaded and linked ticket ${data.linkedTicket.ticketNumber} updated.`
          : 'Revision uploaded.',
      );
      return {
        ok: true,
        linkedTicket: data.linkedTicket,
      };
    },
    [mutateApi, showToast],
  );

  const updateSettings = useCallback(
    async <K extends keyof PlatformSettings>(
      section: K,
      data: PlatformSettings[K],
      label: string,
    ) => {
      const res = await mutateApi('/api/settings', 'PATCH', { section, data, label });
      if (!res) return false;
      showToast(`${label} saved.`);
      return true;
    },
    [mutateApi, showToast],
  );

  const sendBulkEmail = useCallback(
    async (input: {
      subject: string;
      body: string;
      audienceSummary: string;
      recipients: BulkEmailRecipient[];
      invalidEmails?: string[];
      attachments?: EmailAttachmentMeta[];
    }) => {
      const data = await mutateApi('/api/email/send', 'POST', input);
      if (!data) return false;
      const attCount = input.attachments?.length ?? 0;
      showToast(
        attCount > 0
          ? `Formal email "${input.subject.trim()}" with ${attCount} attachment(s) dispatched to ${input.recipients.length} recipient(s).`
          : `Formal email "${input.subject.trim()}" dispatched to ${input.recipients.length} recipient(s).`,
      );
      return true;
    },
    [mutateApi, showToast],
  );

  const createEmailTemplate = useCallback(
    async (input: {
      title: string;
      category: EmailTemplateCategory;
      description: string;
      subject: string;
      body: string;
    }): Promise<{ ok: boolean; template?: EmailTemplate; errors?: Record<string, string> }> => {
      try {
        const res = await fetch('/api/email/templates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = (await res.json()) as ApiStateResponse;
        if (!res.ok) {
          if (res.status === 401) setIsSignedOut(true);
          const firstFieldErr = data.errors ? Object.values(data.errors)[0] : undefined;
          showToast(data.error ?? firstFieldErr ?? 'Failed to save template.', 'error');
          return { ok: false, errors: data.errors };
        }
        if (data.state) setState(data.state);
        showToast(`Template "${input.title.trim()}" added to existing templates.`);
        return { ok: true, template: data.template };
      } catch {
        showToast('Network error saving email template.', 'error');
        return { ok: false };
      }
    },
    [showToast],
  );

  const deleteEmailTemplate = useCallback(
    async (id: string) => {
      const data = await mutateApi(`/api/email/templates/${encodeURIComponent(id)}`, 'DELETE');
      if (!data) return false;
      showToast('Email template removed.', 'info');
      return true;
    },
    [mutateApi, showToast],
  );

  const testSmtpSettings = useCallback(
    async (config: PlatformSettings['email']) => {
      const data = await mutateApi('/api/email/test', 'POST', config);
      if (!data) return false;
      const ok = Boolean(data.ok);
      const toastText =
        typeof data.message === 'string'
          ? data.message
          : ok
            ? 'Live SMTP connection verified.'
            : 'SMTP verification failed.';
      showToast(toastText, ok ? 'success' : 'error');
      return ok;
    },
    [mutateApi, showToast],
  );

  const mutateMail = useCallback(
    async (
      id: string,
      action:
        | 'mark_read'
        | 'mark_unread'
        | 'toggle_star'
        | 'move_to_trash'
        | 'restore'
        | 'delete_forever',
    ) => {
      const data = await mutateApi(`/api/mail/${encodeURIComponent(id)}`, 'PATCH', {
        action,
      });
      if (!data) return false;
      if (action === 'move_to_trash') showToast('Moved message to Trash.', 'info');
      else if (action === 'restore') showToast('Message restored.', 'success');
      else if (action === 'delete_forever') showToast('Message permanently deleted.', 'info');
      return true;
    },
    [mutateApi, showToast],
  );

  const bulkMutateMail = useCallback(
    async (
      ids: string[],
      action:
        | 'mark_read'
        | 'mark_unread'
        | 'star'
        | 'unstar'
        | 'move_to_trash'
        | 'restore'
        | 'delete_forever'
        | 'empty_trash',
    ) => {
      const data = await mutateApi('/api/mail/bulk', 'POST', { ids, action });
      if (!data) return false;
      const labels: Record<typeof action, string> = {
        mark_read: `Marked ${ids.length} message(s) as read.`,
        mark_unread: `Marked ${ids.length} message(s) as unread.`,
        star: `Starred ${ids.length} message(s).`,
        unstar: `Removed star from ${ids.length} message(s).`,
        move_to_trash: `Moved ${ids.length} message(s) to Trash.`,
        restore: `Restored ${ids.length} message(s).`,
        delete_forever: `Permanently deleted ${ids.length} message(s).`,
        empty_trash: 'Emptied Trash folder.',
      };
      showToast(labels[action], action === 'empty_trash' || action === 'delete_forever' ? 'info' : 'success');
      return true;
    },
    [mutateApi, showToast],
  );

  const sendMailCompose = useCallback(
    async (input: {
      draftId?: string;
      to: MailRecipientRef[];
      invalidEmails?: string[];
      subject: string;
      body: string;
      inReplyToId?: string;
      category?: string;
      projectCode?: string;
      attachments?: EmailAttachmentMeta[];
    }): Promise<{ ok: boolean; message?: MailMessage; errors?: Record<string, string> }> => {
      try {
        const res = await fetch('/api/mail/compose', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'send', ...input }),
        });
        const data = (await res.json()) as ApiStateResponse;
        if (!res.ok) {
          if (res.status === 401) setIsSignedOut(true);
          const firstErr = data.errors ? Object.values(data.errors)[0] : undefined;
          showToast(data.error ?? firstErr ?? 'Failed to send email.', 'error');
          return { ok: false, errors: data.errors };
        }
        if (data.state) setState(data.state);
        const attCount = input.attachments?.length ?? 0;
        showToast(
          attCount > 0
            ? `Email "${input.subject.trim()}" with ${attCount} attachment(s) sent to ${input.to.length} recipient(s).`
            : `Email "${input.subject.trim()}" sent to ${input.to.length} recipient(s).`,
        );
        return {
          ok: true,
          message: typeof data.message === 'object' ? data.message : undefined,
        };
      } catch {
        showToast('Network error sending email.', 'error');
        return { ok: false };
      }
    },
    [showToast],
  );

  const saveMailDraft = useCallback(
    async (input: {
      draftId?: string;
      to: MailRecipientRef[];
      invalidEmails?: string[];
      subject: string;
      body: string;
      projectCode?: string;
      attachments?: EmailAttachmentMeta[];
    }): Promise<{ ok: boolean; draft?: MailMessage; errors?: Record<string, string> }> => {
      try {
        const res = await fetch('/api/mail/compose', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_draft', ...input }),
        });
        const data = (await res.json()) as ApiStateResponse;
        if (!res.ok) {
          if (res.status === 401) setIsSignedOut(true);
          const firstErr = data.errors ? Object.values(data.errors)[0] : undefined;
          showToast(data.error ?? firstErr ?? 'Failed to save draft.', 'error');
          return { ok: false, errors: data.errors };
        }
        if (data.state) setState(data.state);
        showToast('Draft saved to Mailbox.', 'info');
        return { ok: true, draft: data.draft };
      } catch {
        showToast('Network error saving draft.', 'error');
        return { ok: false };
      }
    },
    [showToast],
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      await mutateApi('/api/notifications/read', 'POST', { id });
    },
    [mutateApi],
  );

  const markAllNotificationsRead = useCallback(async () => {
    const data = await mutateApi('/api/notifications/read', 'POST', {});
    if (data) {
      showToast('All notifications marked as read.', 'info');
    }
  }, [mutateApi, showToast]);

  const setActiveRolePreview = useCallback(
    async (roleId: RoleId) => {
      const data = await mutateApi('/api/auth/role-preview', 'POST', { roleId });
      if (data) {
        showToast(`Switched workspace view to ${roleId.replace('_', ' ')} permissions.`, 'info');
      }
    },
    [mutateApi, showToast],
  );

  const resetWorkspaceData = useCallback(async () => {
    const data = await mutateApi('/api/state/reset', 'POST', {});
    if (data) {
      showToast('Workspace reset to default institutional dataset.', 'info');
    }
  }, [mutateApi, showToast]);

  const signOut = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/signout', { method: 'POST', body: '{}' });
      if (res.ok) {
        setIsSignedOut(true);
        setAuthSessionState('signed_out');
        setPendingAuthEmail(undefined);
        showToast('Signed out successfully.', 'info');
      }
    } catch {
      showToast('Unable to sign out right now.', 'error');
    }
  }, [showToast]);

  const resumeSession = useCallback(
    async (
      password?: string,
      identifier?: string,
    ): Promise<{ ok: boolean; error?: string; authState?: string; authEmail?: string }> => {
      try {
        const res = await fetch('/api/auth/signin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password, identifier }),
        });
        const data = (await res.json()) as ApiStateResponse;
        if (!res.ok) {
          const err = data.error ?? 'Sign in failed.';
          if (data.authState) {
            setAuthSessionState(data.authState);
            setPendingAuthEmail(data.authEmail);
          }
          showToast(err, 'error');
          return { ok: false, error: err, authState: data.authState, authEmail: data.authEmail };
        }
        if (data.state) {
          setState(data.state);
        }
        setIsSignedOut(false);
        setAuthSessionState('authenticated');
        setPendingAuthEmail(undefined);
        const signedInName = data.user?.name ?? data.state?.currentUser?.name ?? 'User';
        showToast(`Signed in as ${signedInName}.`);
        return { ok: true, authState: 'authenticated' };
      } catch {
        const err = 'Unable to sign in right now.';
        showToast(err, 'error');
        return { ok: false, error: err };
      }
    },
    [showToast],
  );

  const requestPasswordReset = useCallback(
    async (email: string): Promise<{ ok: boolean; message?: string; error?: string }> => {
      try {
        const res = await fetch('/api/auth/password-reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
        if (!res.ok) {
          return { ok: false, error: data.error ?? 'Unable to send password reset email.' };
        }
        return { ok: true, message: data.message };
      } catch {
        return { ok: false, error: 'Network error while requesting password reset.' };
      }
    },
    [],
  );

  const changePassword = useCallback(
    async (newPassword: string, confirmPassword: string) => {
      const data = await mutateApi('/api/auth/password', 'POST', {
        newPassword,
        confirmPassword,
      });
      if (!data) return false;
      showToast('Password changed and hashed securely.');
      return true;
    },
    [mutateApi, showToast],
  );

  const value = useMemo<BuildXContextValue>(
    () => ({
      state,
      route,
      activePageKey,
      navigate,
      showToast,
      commandPaletteOpen,
      setCommandPaletteOpen,
      docsModalOpen,
      setDocsModalOpen,
      mobileNavOpen,
      setMobileNavOpen,
      pendingCreateModal,
      setPendingCreateModal,
      refreshState,
      addStudent,
      updateStudent,
      setStudentStatus,
      bulkUpdateStudentStatus,
      deleteStudents,
      addDepartment,
      updateDepartment,
      assignHod,
      toggleDepartmentStatus,
      addPrincipal,
      updatePrincipal,
      togglePrincipalActive,
      sendPrincipalPasswordReset,
      deletePrincipal,
      updateProjectStatus,
      addProjectComment,
      createProjectSubmission,
      submitProjectRevision,
      updateSettings,
      sendBulkEmail,
      createEmailTemplate,
      deleteEmailTemplate,
      testSmtpSettings,
      mutateMail,
      bulkMutateMail,
      sendMailCompose,
      saveMailDraft,
      markNotificationRead,
      markAllNotificationsRead,
      setActiveRolePreview,
      resetWorkspaceData,
      isSignedOut,
      authSessionState,
      pendingAuthEmail,
      signOut,
      resumeSession,
      requestPasswordReset,
      changePassword,
    }),
    [
      state,
      route,
      activePageKey,
      navigate,
      showToast,
      commandPaletteOpen,
      docsModalOpen,
      mobileNavOpen,
      pendingCreateModal,
      refreshState,
      addStudent,
      updateStudent,
      setStudentStatus,
      bulkUpdateStudentStatus,
      deleteStudents,
      addDepartment,
      updateDepartment,
      assignHod,
      toggleDepartmentStatus,
      addPrincipal,
      updatePrincipal,
      togglePrincipalActive,
      sendPrincipalPasswordReset,
      deletePrincipal,
      updateProjectStatus,
      addProjectComment,
      createProjectSubmission,
      submitProjectRevision,
      updateSettings,
      sendBulkEmail,
      createEmailTemplate,
      deleteEmailTemplate,
      testSmtpSettings,
      mutateMail,
      bulkMutateMail,
      sendMailCompose,
      saveMailDraft,
      markNotificationRead,
      markAllNotificationsRead,
      setActiveRolePreview,
      resetWorkspaceData,
      isSignedOut,
      authSessionState,
      pendingAuthEmail,
      signOut,
      resumeSession,
      requestPasswordReset,
      changePassword,
    ],
  );

  return <BuildXContext.Provider value={value}>{children}</BuildXContext.Provider>;
}

export function useBuildX(): BuildXContextValue {
  const ctx = useContext(BuildXContext);
  if (!ctx) throw new Error('useBuildX must be used within BuildXProvider');
  return ctx;
}
