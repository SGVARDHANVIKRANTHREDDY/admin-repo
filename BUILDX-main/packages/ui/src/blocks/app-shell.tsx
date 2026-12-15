"use client";

import { PanelLeft, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { Button } from "../components/button";
import { Sheet, SheetContent, SheetTitle } from "../components/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "../components/overlay";
import { cn } from "../lib/utils";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** `resource:action` permission required to see this item (filtered by the app). */
  permission?: string;
  badge?: string | number;
  /** Keyboard shortcut sequence, e.g. "g p". */
  shortcut?: string;
};
export type NavGroup = { label: string; items: NavItem[] };

const STORAGE_KEY = "bx:sidebar-collapsed";

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarNav({
  groups,
  collapsed,
  onNavigate,
}: {
  groups: NavGroup[];
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-5 px-2 py-3">
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-0.5">
          {!collapsed ? (
            <p className="text-muted-foreground px-2 pb-1 text-[11px] font-semibold tracking-wider uppercase">
              {group.label}
            </p>
          ) : (
            <span className="bg-sidebar-border mx-auto mb-1 h-px w-6" aria-hidden />
          )}
          {group.items.map((item) => {
            const active = isActive(pathname, item.href);
            const link = (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground flex h-8 items-center gap-2.5 rounded-md px-2 text-sm transition-colors",
                  active && "bg-sidebar-accent text-sidebar-foreground font-medium",
                  collapsed && "justify-center px-0",
                )}
              >
                <item.icon className="size-4 shrink-0" aria-hidden />
                {!collapsed ? (
                  <span className="truncate">{item.title}</span>
                ) : (
                  <span className="sr-only">{item.title}</span>
                )}
                {!collapsed && item.badge !== undefined ? (
                  <span className="bg-primary/10 text-primary ml-auto rounded-full px-1.5 text-[11px] font-medium">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
            return collapsed ? (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{item.title}</TooltipContent>
              </Tooltip>
            ) : (
              link
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/**
 * Application shell: collapsible sidebar (desktop), drawer (mobile), sticky topbar.
 * `brand` and `topbar` are slots so each app controls its own content.
 */
export function AppShell({
  brand,
  nav,
  topbar,
  sidebarFooter,
  children,
}: {
  brand: React.ReactNode;
  nav: NavGroup[];
  topbar?: React.ReactNode;
  sidebarFooter?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      /* storage unavailable */
    }
  }, []);

  const toggle = () => {
    setCollapsed((c) => {
      try {
        window.localStorage.setItem(STORAGE_KEY, c ? "0" : "1");
      } catch {
        /* ignore */
      }
      return !c;
    });
  };

  return (
    <div className="bg-background flex min-h-svh w-full">
      <a
        href="#main"
        className="focus:bg-background sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <aside
        className={cn(
          "border-sidebar-border bg-sidebar sticky top-0 hidden h-svh shrink-0 flex-col border-r transition-[width] duration-200 md:flex",
          collapsed ? "w-14" : "w-60",
        )}
      >
        <div
          className={cn(
            "border-sidebar-border flex h-14 items-center border-b px-3",
            collapsed && "justify-center px-0",
          )}
        >
          {collapsed ? null : brand}
        </div>
        <div className="flex-1 overflow-y-auto">
          <SidebarNav groups={nav} collapsed={collapsed} />
        </div>
        {sidebarFooter && !collapsed ? (
          <div className="border-sidebar-border border-t p-3">{sidebarFooter}</div>
        ) : null}
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="bg-sidebar w-64 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="border-sidebar-border flex h-14 items-center border-b px-3">{brand}</div>
          <SidebarNav groups={nav} collapsed={false} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-background/80 sticky top-0 z-20 flex h-14 items-center gap-2 border-b px-3 backdrop-blur md:px-4">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
          >
            <PanelLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden md:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={toggle}
          >
            <PanelLeft />
          </Button>
          <div className="flex min-w-0 flex-1 items-center gap-2">{topbar}</div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
