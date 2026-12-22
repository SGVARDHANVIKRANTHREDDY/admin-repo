'use client';

import { PasswordInput } from '@/components/ui/password-input';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  ChevronDown,
  Crown,
  LogOut,
  Mail,
  Menu,
  RotateCcw,
  Search,
  Settings,
  Ticket,
  UserRoundCheck,
} from 'lucide-react';
import { NAV_ICON_COMPONENTS } from '@/components/layout/nav-icons';
import { getNavigationForRole } from '@/lib/config/navigation';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input, Label } from '@/components/ui/input-primitives';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useBuildX } from '@/context/BuildXContext';
import { AvatarMonogram } from '@/components/common/UiPrimitives';
import type { UserAccount } from '@/types/buildx';

interface Crumb {
  label: string;
  path?: string;
}

export function TopBar() {
  const {
    state,
    route,
    navigate,
    setCommandPaletteOpen,
    setDocsModalOpen,
    setMobileNavOpen,
    markNotificationRead,
    markAllNotificationsRead,
    setActiveRolePreview,
    resetWorkspaceData,
    signOut,
    resumeSession,
  } = useBuildX();

  const [notifOpen, setNotifOpen] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [desktopMenuPinned, setDesktopMenuPinned] = useState(false);
  const menuCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [switchModalOpen, setSwitchModalOpen] = useState(false);
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [switchPassword, setSwitchPassword] = useState('');
  const [switchError, setSwitchError] = useState('');
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    if (!switchModalOpen) return;
    fetch('/api/auth/accounts?mode=signin')
      .then((r) => (r.ok ? r.json() : { accounts: [] }))
      .then((data: { accounts?: UserAccount[] }) => {
        if (Array.isArray(data.accounts)) {
          setAccounts(data.accounts);
          if (!selectedAccountId && data.accounts.length > 0) {
            setSelectedAccountId(data.accounts[0].email);
          }
        }
      })
      .catch(() => undefined);
  }, [switchModalOpen, selectedAccountId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDesktopMenuOpen(false);
        setDesktopMenuPinned(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (menuCloseTimerRef.current) clearTimeout(menuCloseTimerRef.current);
    };
  }, []);

  const navGroups = useMemo(() => {
    const activeRole = state.currentUser?.role ?? state.activeRolePreview ?? 'super_admin';
    const roleDef = state.roles.find((r) => r.id === activeRole);
    return getNavigationForRole({
      role: activeRole,
      permissions: roleDef?.permissions,
      organizationId: state.currentUser?.organizationId,
      organizationName: state.currentUser?.organizationName,
    });
  }, [
    state.currentUser?.role,
    state.activeRolePreview,
    state.roles,
    state.currentUser?.organizationId,
    state.currentUser?.organizationName,
  ]);

  const openDesktopMenuFromHover = () => {
    if (menuCloseTimerRef.current) {
      clearTimeout(menuCloseTimerRef.current);
      menuCloseTimerRef.current = null;
    }
    setDesktopMenuOpen(true);
  };

  const scheduleDesktopMenuClose = () => {
    if (desktopMenuPinned) return;
    if (menuCloseTimerRef.current) clearTimeout(menuCloseTimerRef.current);
    menuCloseTimerRef.current = setTimeout(() => {
      setDesktopMenuOpen(false);
    }, 180);
  };

  const closeAllMenus = () => {
    setDesktopMenuOpen(false);
    setDesktopMenuPinned(false);
    setMobileNavOpen(false);
  };

  const currentUser = state.currentUser;
  const userName = currentUser?.name ?? 'Signed Out';
  const userEmail =
    currentUser?.email ?? state.settings.general.supportEmail;
  const realRoleName =
    state.roles.find((r) => r.id === (currentUser?.role ?? 'super_admin'))?.name ??
    'Super Admin';

  const unreadCount = state.notifications.filter((n) => !n.read).length;
  const activeRole =
    state.roles.find((r) => r.id === state.activeRolePreview)?.name ?? realRoleName;

  const crumbs: Crumb[] = useMemo(() => {
    const base: Crumb = { label: 'Home', path: '/' };
    if (route === '/') return [base, { label: 'Dashboard' }];
    if (route === '/students') return [base, { label: 'Students & Accounts' }];
    if (route === '/departments') return [base, { label: 'Departments & HODs' }];
    if (route === '/principals') return [base, { label: 'Principal Accounts' }];
    if (route === '/projects') return [base, { label: 'Project Approvals' }];
    if (route.startsWith('/projects/')) {
      const id = route.slice('/projects/'.length);
      const proj = state.projects.find((p) => p.id === id);
      return [
        base,
        { label: 'Project Approvals', path: '/projects' },
        { label: proj ? proj.code : id },
      ];
    }
    if (route === '/reports') return [base, { label: 'Reports & Analytics' }];
    if (route === '/logs') return [base, { label: 'Audit Logs' }];
    if (route === '/email') return [base, { label: 'Email Management' }];
    if (route === '/tickets') return [base, { label: 'Ticket Management' }];
    if (route.startsWith('/tickets/')) {
      const id = route.slice('/tickets/'.length);
      return [
        base,
        { label: 'Ticket Management', path: '/tickets' },
        { label: id },
      ];
    }
    if (route === '/organizations') return [base, { label: 'Organizations' }];
    if (route.startsWith('/organizations/')) {
      return [
        base,
        { label: 'Organizations', path: '/organizations' },
        { label: 'Organization Details' },
      ];
    }
    if (route === '/events') return [base, { label: 'Event Management' }];
    if (route === '/events/new') {
      return [base, { label: 'Event Management', path: '/events' }, { label: 'Create Event' }];
    }
    if (route === '/events/registrations') {
      return [base, { label: 'Event Management', path: '/events' }, { label: 'Registrations' }];
    }
    if (route === '/events/tasks') {
      return [base, { label: 'Event Management', path: '/events' }, { label: 'Team & Tasks' }];
    }
    if (route === '/events/certificates') {
      return [
        base,
        { label: 'Event Management', path: '/events' },
        { label: 'Certificate Management' },
      ];
    }
    if (route.startsWith('/events/')) {
      const id = route.slice('/events/'.length);
      return [
        base,
        { label: 'Event Management', path: '/events' },
        { label: id },
      ];
    }
    if (route === '/settings') return [base, { label: 'Platform Settings' }];
    return [base, { label: 'Page not found' }];
  }, [route, state.projects]);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      {/* Primary Bar */}
      <div className="flex min-h-[70px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left Role Console + Menu Toggle (Desktop Click/Hover + Mobile Drawer) */}
        <div
          className="relative flex min-w-0 items-center gap-3"
          onMouseEnter={openDesktopMenuFromHover}
          onMouseLeave={scheduleDesktopMenuClose}
        >
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => {
              if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                setMobileNavOpen((prev) => !prev);
                return;
              }
              setDesktopMenuOpen((prev) => {
                const next = !prev;
                setDesktopMenuPinned(next);
                return next;
              });
            }}
            aria-expanded={desktopMenuOpen}
            aria-controls="topbar-quick-nav-menu"
            aria-label="Toggle navigation menu"
            className="h-9 w-9 shrink-0 rounded-xl border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-700 cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </Button>
          {desktopMenuOpen && (
            <div
              id="topbar-quick-nav-menu"
              role="region"
              aria-label="Admin Portal Navigation Menu"
              className="absolute top-[calc(100%+10px)] left-0 z-50 hidden w-[340px] rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xl lg:block"
            >
              <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900">
                    {realRoleName} Navigation
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    Jump across workspace &amp; administration modules
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeAllMenus}
                  aria-label="Back and close navigation menu"
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Close</span>
                </button>
              </div>
              <div className="max-h-[70vh] space-y-3 overflow-y-auto pr-0.5">
                <div>
                  <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Workspace
                  </p>
                  <ul className="space-y-0.5">
                    {navGroups.workspace.map((item) => {
                      const Icon = NAV_ICON_COMPONENTS[item.icon];
                      const active =
                        item.path === '/'
                          ? route === '/'
                          : route === item.path || route.startsWith(`${item.path}/`);
                      return (
                        <li key={item.id}>
                          <Link
                            href={item.path}
                            onClick={closeAllMenus}
                            aria-current={active ? 'page' : undefined}
                            className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                              active
                                ? 'bg-[#e6f0ff] font-semibold text-[#1d4ed8]'
                                : 'font-medium text-slate-700 hover:bg-blue-50/70 hover:text-slate-900'
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                {navGroups.administration.length > 0 && (
                  <div>
                    <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Administration
                    </p>
                    <ul className="space-y-0.5">
                      {navGroups.administration.map((item) => {
                        const Icon = NAV_ICON_COMPONENTS[item.icon];
                        const active =
                          route === item.path || route.startsWith(`${item.path}/`);
                        return (
                          <li key={item.id}>
                            <Link
                              href={item.path}
                              onClick={closeAllMenus}
                              aria-current={active ? 'page' : undefined}
                              className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                                active
                                  ? 'bg-[#e6f0ff] font-semibold text-[#1d4ed8]'
                                  : 'font-medium text-slate-700 hover:bg-blue-50/70 hover:text-slate-900'
                              }`}
                            >
                              <Icon className="h-4 w-4 shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
          <Image
            src="/assets/brand_buildx_x_mark.png"
            alt={state.settings.general.platformName}
            width={28}
            height={28}
            className="h-7 w-7 shrink-0 object-contain sm:hidden"
          />
          <div className="hidden items-center gap-2 sm:flex">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-500 ring-1 ring-amber-200/70">
              <Crown className="h-4 w-4" />
            </span>
            <span className="truncate font-display text-sm font-bold tracking-tight text-slate-900">
              {realRoleName} Console
            </span>
          </div>
        </div>

        {/* Centered Search Trigger */}
        <div role="search" className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label={`Search ${state.settings.general.platformName}`}
            className="group flex h-10 w-full max-w-[440px] items-center justify-between gap-3 rounded-full border border-slate-200/90 bg-[#f4f7fc] px-4 text-left transition-colors hover:border-[var(--bx-accent-border)] hover:bg-white focus-visible:outline-2 focus-visible:outline-[var(--bx-accent)] cursor-pointer"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Search className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[var(--bx-accent)]" />
              <span className="truncate text-[13px] text-slate-500">
                <span className="sm:hidden">Search {state.settings.general.platformName}...</span>
                <span className="hidden sm:inline">
                  Search students, projects, departments...
                </span>
              </span>
            </span>
            <kbd className="hidden rounded-full border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-400 sm:inline-block">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Utility Actions */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Notifications */}
          <Popover open={notifOpen} onOpenChange={setNotifOpen}>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Notifications, ${unreadCount} unread`}
                  className="relative h-10 w-10 rounded-lg text-slate-600 hover:bg-slate-100"
                />
              }
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span
                  className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-md px-1 text-[10px] font-bold text-white ring-2 ring-white tabular-nums"
                  style={{ backgroundColor: 'var(--bx-accent)' }}
                >
                  {unreadCount}
                </span>
              )}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[340px] rounded-xl p-0 shadow-lg">
              <div className="flex items-center justify-between border-b px-4 py-3.5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Notifications</h3>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {unreadCount} unread updates
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[var(--bx-accent-soft-text)] hover:bg-[var(--bx-accent-soft)] cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>
              <ul className="max-h-[340px] divide-y overflow-y-auto">
                {state.notifications.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        setNotifOpen(false);
                        navigate(n.targetRoute);
                      }}
                      className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-[var(--bx-surface-tint)] cursor-pointer ${
                        n.read ? 'bg-white' : 'bg-[var(--bx-surface-tint)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {n.title}
                        </span>
                        <span className="shrink-0 text-[11px] text-slate-400">
                          {n.timeLabel}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600">
                        {n.description}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
              {state.notifications.length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-slate-500">
                  No notifications yet.
                </p>
              )}
            </PopoverContent>
          </Popover>

          <div className="hidden h-7 w-px bg-slate-200 sm:block" />

          {/* Admin Profile */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  aria-label="Open profile menu"
                  className="h-auto gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-slate-50 sm:px-2.5"
                />
              }
            >
              <AvatarMonogram name={userName} tone="accent" size="sm" />
              <span className="hidden min-w-0 sm:block">
                <span className="block max-w-[130px] truncate text-xs font-semibold text-slate-900">
                  {realRoleName}
                </span>
                <span className="block max-w-[130px] truncate text-[11px] text-slate-500">
                  {userName}
                </span>
              </span>
              <ChevronDown className="hidden h-4 w-4 text-slate-400 sm:block" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 rounded-xl p-2 shadow-lg">
              <div className="flex items-center gap-3 px-2 py-2.5">
                <AvatarMonogram name={userName} tone="accent" size="md" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{userName}</p>
                  <p className="truncate text-xs text-slate-500">
                    {userEmail}
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--bx-accent-soft-text)]">
                    Authenticated: {realRoleName}
                    {currentUser?.departmentCode ? ` · ${currentUser.departmentCode}` : ''}
                  </p>
                </div>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setSwitchModalOpen(true)}
                className="rounded-lg text-xs font-medium text-[var(--bx-accent-soft-text)]"
              >
                <UserRoundCheck className="mr-2 h-4 w-4" />
                Switch Authenticated Account…
              </DropdownMenuItem>
              {currentUser?.role === 'super_admin' && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="text-[11px] font-medium text-slate-500">
                      UI preview label (non-auth)
                    </DropdownMenuLabel>
                    {state.roles.map((r) => (
                      <DropdownMenuItem
                        key={r.id}
                        onClick={() => setActiveRolePreview(r.id)}
                        className={`justify-between rounded-lg text-xs ${
                          state.activeRolePreview === r.id
                            ? 'bg-[var(--bx-accent-soft)] font-semibold text-[var(--bx-accent-soft-text)]'
                            : 'text-slate-600'
                        }`}
                      >
                        <span>{r.name}</span>
                        {state.activeRolePreview === r.id && (
                          <Check className="h-4 w-4 text-[var(--bx-accent)]" />
                        )}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/tickets')} className="rounded-lg text-xs">
                <Ticket className="mr-2 h-4 w-4 text-slate-400" />
                Ticket Management
              </DropdownMenuItem>
              {currentUser?.role !== 'student' && (
                <>
                  <DropdownMenuItem onClick={() => navigate('/email')} className="rounded-lg text-xs">
                    <Mail className="mr-2 h-4 w-4 text-slate-400" />
                    Email Management
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/settings')} className="rounded-lg text-xs">
                    <Settings className="mr-2 h-4 w-4 text-slate-400" />
                    Platform Settings
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuItem onClick={() => setDocsModalOpen(true)} className="rounded-lg text-xs">
                <BookOpen className="mr-2 h-4 w-4 text-slate-400" />
                Admin Guide
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {currentUser?.role === 'super_admin' && (
                <DropdownMenuItem variant="destructive" onClick={resetWorkspaceData} className="rounded-lg text-xs">
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Reset Workspace Data
                </DropdownMenuItem>
              )}
              <DropdownMenuItem variant="destructive" onClick={signOut} className="rounded-lg text-xs">
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Breadcrumbs (shown on subpages to keep dashboard header clean) */}
      {route !== '/' && (
        <div className="flex min-h-[38px] items-center border-t border-slate-100 bg-[#f8faff] px-4 sm:px-6 lg:px-8">
          <Breadcrumb>
            <BreadcrumbList className="gap-2 text-xs">
              {crumbs.map((c, idx) => {
                const isLast = idx === crumbs.length - 1;
                return (
                  <React.Fragment key={`${c.label}-${idx}`}>
                    {idx > 0 && <BreadcrumbSeparator className="text-slate-300" />}
                    <BreadcrumbItem>
                      {c.path && !isLast ? (
                        <BreadcrumbLink
                          href={c.path}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(c.path!);
                          }}
                          className="font-medium text-slate-500 hover:text-[var(--bx-accent-soft-text)]"
                        >
                          {c.label}
                        </BreadcrumbLink>
                      ) : (
                        <BreadcrumbPage className="font-semibold text-slate-900">
                          {c.label}
                        </BreadcrumbPage>
                      )}
                    </BreadcrumbItem>
                  </React.Fragment>
                );
              })}
            </BreadcrumbList>
          </Breadcrumb>
          <span className="ml-auto hidden text-xs text-slate-500 md:block">
            Signed in: <span className="font-semibold text-slate-800">{userName}</span> ({realRoleName}
            {activeRole !== realRoleName ? ` · Preview: ${activeRole}` : ''})
          </span>
        </div>
      )}

      <Dialog open={switchModalOpen} onOpenChange={setSwitchModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <UserRoundCheck className="h-4 w-4 text-[var(--bx-accent)]" />
              Switch Authenticated Account
            </DialogTitle>
            <DialogDescription className="text-xs">
              Issues a real server-signed HttpOnly session cookie for the selected user account. Server permissions strictly follow this authenticated identity.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSwitchError('');
              setSwitching(true);
              const res = await resumeSession(
                switchPassword || undefined,
                selectedAccountId || undefined,
              );
              setSwitching(false);
              if (!res.ok) {
                setSwitchError(res.error ?? 'Unable to switch account.');
              } else {
                setSwitchPassword('');
                setSwitchModalOpen(false);
                if (selectedAccountId.includes('@student.')) {
                  navigate('/tickets');
                }
              }
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="switch-account-select" className="text-xs">
                Select account
              </Label>
              <Select
                value={selectedAccountId}
                onValueChange={(v) => {
                  if (v) {
                    setSelectedAccountId(v);
                    setSwitchError('');
                  }
                }}
              >
                <SelectTrigger id="switch-account-select" className="w-full text-xs">
                  <SelectValue>
                    {(() => {
                      const found = accounts.find((a) => a.email === selectedAccountId);
                      return found
                        ? `${found.name} (${found.role.replace('_', ' ')})`
                        : selectedAccountId || 'Choose account…';
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((acc) => (
                    <SelectItem key={acc.id} value={acc.email}>
                      {acc.name} · {acc.role.replace('_', ' ')} ({acc.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="switch-account-password" className="text-xs">
                Password (if configured for this account)
              </Label>
              <PasswordInput
                id="switch-account-password"
                value={switchPassword}
                onChange={(e) => {
                  setSwitchPassword(e.target.value);
                  if (switchError) setSwitchError('');
                }}
                placeholder="Leave blank if no custom password set"
              />
              {switchError && (
                <p className="text-xs font-medium text-rose-600">{switchError}</p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSwitchModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={switching || !selectedAccountId} className="text-xs">
                {switching ? 'Signing in…' : 'Sign in as account'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </header>
  );
}
