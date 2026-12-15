"use client";

import { ChevronRight, PanelLeft, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/overlay";
import { cn } from "@/lib/utils";

export type NavSubItem = {
  title: string;
  href: string;
  icon?: LucideIcon;
};

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** `resource:action` permission required to see this item (filtered by the app). */
  permission?: string;
  badge?: string | number;
  /** Keyboard shortcut sequence, e.g. "g p". */
  shortcut?: string;
  children?: NavSubItem[];
};
export type NavGroup = { label: string; items: NavItem[] };

const STORAGE_KEY = "bx:sidebar-collapsed";

function bestActiveHref(pathname: string, groups: NavGroup[]) {
  let best: string | null = null;
  for (const group of groups) {
    for (const item of group.items) {
      const candidates = [item.href, ...(item.children?.map((c) => c.href) ?? [])];
      for (const href of candidates) {
        const matches =
          href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
        if (matches && (!best || href.length > best.length)) {
          best = href;
        }
      }
    }
  }
  return best;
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
  const activeHref = bestActiveHref(pathname, groups);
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
            const active =
              activeHref === item.href ||
              (item.children?.some((c) => c.href === activeHref) ?? false);

            if (item.children?.length) {
              const trigger = (
                <button
                  type="button"
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-sm transition-colors",
                    active && "bg-sidebar-accent text-sidebar-foreground font-medium",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <item.icon className="size-4 shrink-0" aria-hidden />
                  {!collapsed ? (
                    <>
                      <span className="truncate">{item.title}</span>
                      <ChevronRight
                        className="text-muted-foreground ml-auto size-3.5"
                        aria-hidden
                      />
                    </>
                  ) : (
                    <span className="sr-only">{item.title}</span>
                  )}
                </button>
              );

              return (
                <DropdownMenu key={item.href}>
                  <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
                  <DropdownMenuContent
                    side={onNavigate ? "bottom" : "right"}
                    align="start"
                    className="w-48"
                  >
                    {item.children.map((sub) => (
                      <DropdownMenuItem key={sub.href} asChild>
                        <Link href={sub.href} onClick={onNavigate}>
                          {sub.icon ? <sub.icon className="size-4" aria-hidden /> : null}
                          {sub.title}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            }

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
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const collapsed = React.useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === "undefined") return () => {};
      const handler = () => onStoreChange();
      window.addEventListener("storage", handler);
      window.addEventListener("buildx-sidebar-toggle", handler);
      return () => {
        window.removeEventListener("storage", handler);
        window.removeEventListener("buildx-sidebar-toggle", handler);
      };
    },
    () => {
      if (typeof window === "undefined") return false;
      try {
        return window.localStorage.getItem(STORAGE_KEY) === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );

  const toggle = () => {
    try {
      const next = !collapsed;
      window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      window.dispatchEvent(new Event("buildx-sidebar-toggle"));
    } catch {
      /* ignore */
    }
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

      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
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
        <main
          id="main"
          className="mx-auto w-full max-w-[1360px] min-w-0 flex-1 px-4 py-6 md:px-6 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
