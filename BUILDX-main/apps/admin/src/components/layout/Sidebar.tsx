'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  HelpCircle,
  Settings,
  Sparkles,
} from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { NAV_ICON_COMPONENTS } from '@/components/layout/nav-icons';
import { useBuildX } from '@/context/BuildXContext';
import { computeDashboardMetrics, countMailboxFolders } from '@/lib/analytics';
import {
  EVENT_SUBMENU_ITEMS,
  getNavigationForRole,
  PROJECT_SUBMENU_ITEMS,
  TICKET_SUBMENU_ITEMS,
  type NavBadgeKey,
} from '@/lib/config/navigation';
import type { TicketQueueTab } from '@/types/buildx';

interface NavItem {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

function SidebarInner() {
  const {
    state,
    route,
    mobileNavOpen,
    setMobileNavOpen,
    setDocsModalOpen,
  } = useBuildX();
  const searchParams = useSearchParams();

  const isTicketsRoute = route === '/tickets' || route.startsWith('/tickets/');
  const currentScopeKey = isTicketsRoute ? 'tickets' : 'other';
  const [ticketToggle, setTicketToggle] = useState<{
    scopeKey: 'tickets' | 'other';
    open: boolean;
  } | null>(null);

  const isTicketMenuExpanded =
    ticketToggle && ticketToggle.scopeKey === currentScopeKey
      ? ticketToggle.open
      : isTicketsRoute;

  const isEventsRoute = route === '/events' || route.startsWith('/events/');
  const currentEventScopeKey = isEventsRoute ? 'events' : 'other';
  const [eventToggle, setEventToggle] = useState<{
    scopeKey: 'events' | 'other';
    open: boolean;
  } | null>(null);

  const isEventMenuExpanded =
    eventToggle && eventToggle.scopeKey === currentEventScopeKey
      ? eventToggle.open
      : isEventsRoute;

  const isProjectsRoute = route === '/projects' || route.startsWith('/projects/');
  const currentProjectScopeKey = isProjectsRoute ? 'projects' : 'other';
  const [projectToggle, setProjectToggle] = useState<{
    scopeKey: 'projects' | 'other';
    open: boolean;
  } | null>(null);

  const isProjectMenuExpanded =
    projectToggle && projectToggle.scopeKey === currentProjectScopeKey
      ? projectToggle.open
      : isProjectsRoute;

  const activeTicketQueue = (() => {
    if (route !== '/tickets') return null;
    const param = searchParams.get('queue') as TicketQueueTab | null;
    if (param && TICKET_SUBMENU_ITEMS.some((item) => item.queue === param)) {
      return param;
    }
    return 'all';
  })();

  const metrics = useMemo(() => computeDashboardMetrics(state), [state]);
  const mailboxCounts = useMemo(
    () => countMailboxFolders(state.mailbox ?? []),
    [state.mailbox],
  );
  const activeTicketsCount = state.ticketStats
    ? Math.max(0, state.ticketStats.total - state.ticketStats.closed)
    : 0;
  const isStudent = state.currentUser?.role === 'student';

  const brandDisplayName =
    state.settings.general.platformName === 'BuildX'
      ? 'Build-X'
      : state.settings.general.platformName;

  const badgeMap: Record<NavBadgeKey, number | undefined> = useMemo(
    () => ({
      pendingApprovals: metrics.pendingApprovals,
      inboxUnread: mailboxCounts.inboxUnread,
      activeTickets: activeTicketsCount,
      organizationsCount: state.organizationsCount,
      upcomingEvents: state.eventStats?.upcomingEvents,
    }),
    [
      metrics.pendingApprovals,
      mailboxCounts.inboxUnread,
      activeTicketsCount,
      state.organizationsCount,
      state.eventStats?.upcomingEvents,
    ],
  );

  const { mainMenu, systemMenu } = useMemo(() => {
    const activeRole = state.currentUser?.role ?? state.activeRolePreview ?? 'super_admin';
    const roleDef = state.roles.find((r) => r.id === activeRole);
    const navConfig = getNavigationForRole({
      role: activeRole,
      permissions: roleDef?.permissions,
      organizationId: state.currentUser?.organizationId,
      organizationName: state.currentUser?.organizationName,
    });
    const toNavItem = (item: (typeof navConfig.workspace)[number]): NavItem => ({
      path: item.path,
      label: item.label,
      icon: NAV_ICON_COMPONENTS[item.icon],
      badge: item.badgeKey ? badgeMap[item.badgeKey] : undefined,
    });
    return {
      mainMenu: navConfig.workspace.map(toNavItem),
      systemMenu: navConfig.administration.map(toNavItem),
    };
  }, [
    state.currentUser?.role,
    state.activeRolePreview,
    state.roles,
    state.currentUser?.organizationId,
    state.currentUser?.organizationName,
    badgeMap,
  ]);

  const isActive = (path: string) => {
    if (path === '/') return route === '/';
    return route === path || route.startsWith(`${path}/`);
  };

  const renderTicketExpandableItem = (item: NavItem) => {
    const active = isActive(item.path);
    const Icon = item.icon;

    return (
      <li key={item.path}>
        <div
          className={`group flex items-center justify-between gap-1 rounded-xl pr-1.5 transition-colors duration-150 ${
            active
              ? 'bg-[#e6f0ff] text-[#1d4ed8] ring-1 ring-blue-200/70'
              : 'text-slate-600 hover:bg-blue-50/70 hover:text-slate-900'
          }`}
        >
          <Link
            href="/tickets"
            onClick={() => {
              setTicketToggle({ scopeKey: 'tickets', open: true });
              setMobileNavOpen(false);
            }}
            aria-current={active ? 'page' : undefined}
            className="flex min-w-0 flex-1 items-center justify-between gap-2 py-2.5 pl-3 text-[13px] whitespace-nowrap"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-[#1a73e8]' : 'text-slate-500 group-hover:text-slate-700'
                }`}
              />
              <span className={`truncate ${active ? 'font-semibold' : 'font-medium'}`}>
                {item.label}
              </span>
            </span>

            {typeof item.badge === 'number' && item.badge > 0 && (
              <span
                className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md px-1.5 text-[11px] font-semibold tabular-nums ${
                  active
                    ? 'bg-[#1a73e8] text-white'
                    : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {item.badge}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() =>
              setTicketToggle({
                scopeKey: currentScopeKey,
                open: !isTicketMenuExpanded,
              })
            }
            aria-expanded={isTicketMenuExpanded}
            aria-controls="ticket-management-submenu"
            aria-label={
              isTicketMenuExpanded
                ? 'Collapse Ticket Management submenu'
                : 'Expand Ticket Management submenu'
            }
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
              active
                ? 'text-[#1d4ed8] hover:bg-blue-200/50'
                : 'text-slate-500 hover:bg-blue-100/60 hover:text-slate-800'
            }`}
          >
            {isTicketMenuExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        </div>

        {isTicketMenuExpanded && (
          <ul
            id="ticket-management-submenu"
            aria-label="Ticket Management sections"
            className="mt-1 ml-5 space-y-0.5 border-l border-blue-200/80 pl-3"
          >
            {TICKET_SUBMENU_ITEMS.map((sub) => {
              const subActive = activeTicketQueue === sub.queue;
              return (
                <li key={sub.queue}>
                  <Link
                    href={sub.href}
                    onClick={() => setMobileNavOpen(false)}
                    aria-current={subActive ? 'page' : undefined}
                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12px] transition-colors duration-150 whitespace-nowrap ${
                      subActive
                        ? 'bg-[#e6f0ff] font-semibold text-[#1d4ed8]'
                        : 'font-medium text-slate-600 hover:bg-blue-50/70 hover:text-slate-900'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                        subActive ? 'bg-[#1a73e8]' : 'bg-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{sub.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </li>
    );
  };

  const renderEventExpandableItem = (item: NavItem) => {
    const active = isActive(item.path);
    const Icon = item.icon;
    const canCreateEv =
      state.currentUser?.role === 'super_admin' ||
      state.currentUser?.role === 'organization_lead';
    const subItems = EVENT_SUBMENU_ITEMS.filter(
      (sub) => !sub.superAdminOnly || canCreateEv,
    );

    return (
      <li key={item.path}>
        <div
          className={`group flex items-center justify-between gap-1 rounded-xl pr-1.5 transition-colors duration-150 ${
            active
              ? 'bg-[#e6f0ff] text-[#1d4ed8] ring-1 ring-blue-200/70'
              : 'text-slate-600 hover:bg-blue-50/70 hover:text-slate-900'
          }`}
        >
          <Link
            href="/events"
            onClick={() => {
              setEventToggle({ scopeKey: 'events', open: true });
              setMobileNavOpen(false);
            }}
            aria-current={active ? 'page' : undefined}
            className="flex min-w-0 flex-1 items-center justify-between gap-2 py-2.5 pl-3 text-[13px] whitespace-nowrap"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-[#1a73e8]' : 'text-slate-500 group-hover:text-slate-700'
                }`}
              />
              <span className={`truncate ${active ? 'font-semibold' : 'font-medium'}`}>
                {item.label}
              </span>
            </span>

            {typeof item.badge === 'number' && item.badge > 0 && (
              <span
                className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md px-1.5 text-[11px] font-semibold tabular-nums ${
                  active
                    ? 'bg-[#1a73e8] text-white'
                    : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {item.badge}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() =>
              setEventToggle({
                scopeKey: currentEventScopeKey,
                open: !isEventMenuExpanded,
              })
            }
            aria-expanded={isEventMenuExpanded}
            aria-controls="event-management-submenu"
            aria-label={
              isEventMenuExpanded
                ? 'Collapse Event Management submenu'
                : 'Expand Event Management submenu'
            }
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
              active
                ? 'text-[#1d4ed8] hover:bg-blue-200/50'
                : 'text-slate-500 hover:bg-blue-100/60 hover:text-slate-800'
            }`}
          >
            {isEventMenuExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        </div>

        {isEventMenuExpanded && (
          <ul
            id="event-management-submenu"
            aria-label="Event Management sections"
            className="mt-1 ml-5 space-y-0.5 border-l border-blue-200/80 pl-3"
          >
            {subItems.map((sub) => {
              const subActive =
                sub.href === '/events'
                  ? route === '/events'
                  : route === sub.href || route.startsWith(`${sub.href}/`);
              return (
                <li key={sub.key}>
                  <Link
                    href={sub.href}
                    onClick={() => setMobileNavOpen(false)}
                    aria-current={subActive ? 'page' : undefined}
                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12px] transition-colors duration-150 whitespace-nowrap ${
                      subActive
                        ? 'bg-[#e6f0ff] font-semibold text-[#1d4ed8]'
                        : 'font-medium text-slate-600 hover:bg-blue-50/70 hover:text-slate-900'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                        subActive ? 'bg-[#1a73e8]' : 'bg-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{sub.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </li>
    );
  };

  const renderProjectExpandableItem = (item: NavItem) => {
    const active = isActive(item.path);
    const Icon = item.icon;

    return (
      <li key={item.path}>
        <div
          className={`group flex items-center justify-between gap-1 rounded-xl pr-1.5 transition-colors duration-150 ${
            active
              ? 'bg-[#e6f0ff] text-[#1d4ed8] ring-1 ring-blue-200/70'
              : 'text-slate-600 hover:bg-blue-50/70 hover:text-slate-900'
          }`}
        >
          <Link
            href="/projects"
            onClick={() => {
              setProjectToggle({ scopeKey: 'projects', open: true });
              setMobileNavOpen(false);
            }}
            aria-current={active ? 'page' : undefined}
            className="flex min-w-0 flex-1 items-center justify-between gap-2 py-2.5 pl-3 text-[13px] whitespace-nowrap"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-[#1a73e8]' : 'text-slate-500 group-hover:text-slate-700'
                }`}
              />
              <span className={`truncate ${active ? 'font-semibold' : 'font-medium'}`}>
                {item.label}
              </span>
            </span>

            {typeof item.badge === 'number' && item.badge > 0 && (
              <span
                className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md px-1.5 text-[11px] font-semibold tabular-nums ${
                  active
                    ? 'bg-[#1a73e8] text-white'
                    : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {item.badge}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() =>
              setProjectToggle({
                scopeKey: currentProjectScopeKey,
                open: !isProjectMenuExpanded,
              })
            }
            aria-expanded={isProjectMenuExpanded}
            aria-controls="project-approvals-submenu"
            aria-label={
              isProjectMenuExpanded
                ? 'Collapse Project Approvals submenu'
                : 'Expand Project Approvals submenu'
            }
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
              active
                ? 'text-[#1d4ed8] hover:bg-blue-200/50'
                : 'text-slate-500 hover:bg-blue-100/60 hover:text-slate-800'
            }`}
          >
            {isProjectMenuExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        </div>

        {isProjectMenuExpanded && (
          <ul
            id="project-approvals-submenu"
            aria-label="Project Approvals sections"
            className="mt-1 ml-5 space-y-0.5 border-l border-blue-200/80 pl-3"
          >
            {PROJECT_SUBMENU_ITEMS.map((sub) => {
              const subActive =
                sub.href === '/projects'
                  ? route === '/projects' ||
                    (route.startsWith('/projects/') && !route.startsWith('/projects/requests'))
                  : route === sub.href || route.startsWith(`${sub.href}/`);
              return (
                <li key={sub.key}>
                  <Link
                    href={sub.href}
                    onClick={() => setMobileNavOpen(false)}
                    aria-current={subActive ? 'page' : undefined}
                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12px] transition-colors duration-150 whitespace-nowrap ${
                      subActive
                        ? 'bg-[#e6f0ff] font-semibold text-[#1d4ed8]'
                        : 'font-medium text-slate-600 hover:bg-blue-50/70 hover:text-slate-900'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                        subActive ? 'bg-[#1a73e8]' : 'bg-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{sub.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </li>
    );
  };

  const renderNavLink = (item: NavItem) => {
    if (item.path === '/projects' && !isStudent) {
      return renderProjectExpandableItem(item);
    }
    if (item.path === '/tickets' && !isStudent) {
      return renderTicketExpandableItem(item);
    }
    if (item.path === '/events' && !isStudent) {
      return renderEventExpandableItem(item);
    }

    const active = isActive(item.path);
    const Icon = item.icon;

    return (
      <li key={item.path}>
        <Link
          href={item.path}
          onClick={() => setMobileNavOpen(false)}
          aria-current={active ? 'page' : undefined}
          className={`group flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-colors duration-150 whitespace-nowrap ${
            active
              ? 'bg-[#e6f0ff] text-[#1d4ed8] ring-1 ring-blue-200/70'
              : 'text-slate-600 hover:bg-blue-50/70 hover:text-slate-900'
          }`}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Icon
              className={`h-4 w-4 shrink-0 ${
                active ? 'text-[#1a73e8]' : 'text-slate-500 group-hover:text-slate-700'
              }`}
            />
            <span className={`truncate ${active ? 'font-semibold' : 'font-medium'}`}>
              {item.label}
            </span>
          </span>
          {typeof item.badge === 'number' && item.badge > 0 && (
            <span
              className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md px-1.5 text-[11px] font-semibold tabular-nums ${
                active
                  ? 'bg-[#1a73e8] text-white'
                  : 'bg-slate-200/80 text-slate-700'
              }`}
            >
              {item.badge}
            </span>
          )}
        </Link>
      </li>
    );
  };

  const sidebarContent = (
    <div className="flex h-full min-h-0 w-64 flex-col bg-[#f7faff] text-slate-900">
      {/* Brand */}
      <div className="flex h-[70px] shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/80 px-5">
        <Link
          href="/"
          onClick={() => setMobileNavOpen(false)}
          aria-label={`${brandDisplayName} Console`}
          className="flex min-w-0 items-center gap-2.5"
        >
          <Image
            src="/assets/brand_buildx_x_mark.png"
            alt={brandDisplayName}
            width={32}
            height={32}
            className="h-8 w-8 shrink-0 object-contain"
          />
          <span className="min-w-0">
            <span className="block truncate font-display text-[17px] font-extrabold tracking-tight text-slate-900">
              {brandDisplayName}
            </span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-blue-50 hover:text-slate-900 lg:hidden cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav
        aria-label="Main navigation"
        className="bx-no-scrollbar flex-1 min-h-0 space-y-5 overflow-y-auto px-3.5 py-5"
      >
        <div>
          <p className="mb-2 flex items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-[#1a73e8]" />
            Workspace
          </p>
          <ul className="space-y-1">{mainMenu.map(renderNavLink)}</ul>
        </div>
        {systemMenu.length > 0 && (
          <div>
            <p className="mb-2 flex items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <Settings className="h-3.5 w-3.5 text-[#1a73e8]" />
              Administration
            </p>
            <ul className="space-y-1">{systemMenu.map(renderNavLink)}</ul>
          </div>
        )}
      </nav>

      {/* Support Footer */}
      <div className="shrink-0 border-t border-slate-200/80 bg-white/60 p-3.5">
        <p className="mb-1.5 flex items-center gap-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <HelpCircle className="h-3.5 w-3.5 text-[#1a73e8]" />
          Support
        </p>
        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            setDocsModalOpen(true);
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium text-slate-600 transition-colors hover:bg-blue-50/70 hover:text-slate-900 cursor-pointer"
        >
          <HelpCircle className="h-4 w-4 shrink-0 text-slate-500" />
          <span className="truncate">Help &amp; Documentation</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden shrink-0 border-r border-slate-200/80 lg:sticky lg:top-0 lg:block lg:h-screen lg:w-64">
        {sidebarContent}
      </aside>
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          className="w-64 border-slate-200 bg-[#f7faff] p-0 sm:max-w-64"
          showCloseButton={false}
        >
          <SheetTitle className="sr-only">Navigation menu</SheetTitle>
          {sidebarContent}
        </SheetContent>
      </Sheet>
    </>
  );
}

export function Sidebar() {
  return (
    <Suspense fallback={<aside className="hidden w-64 shrink-0 border-r border-slate-200/80 bg-[#f7faff] lg:block" />}>
      <SidebarInner />
    </Suspense>
  );
}
