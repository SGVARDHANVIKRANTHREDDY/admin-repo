"use client";

import { can } from "@buildx/auth";
import { useAccess } from "@buildx/auth/react";
import { LiveNotificationBell } from "@buildx/notifications/client";
import { AppShell, type NavGroup } from "@buildx/ui/blocks/app-shell";
import { CommandMenu } from "@buildx/ui/blocks/command-menu";
import { ThemeToggle } from "@buildx/ui/blocks/theme";
import { Badge } from "@buildx/ui/components/badge";
import { Button } from "@buildx/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@buildx/ui/components/dropdown-menu";
import { Avatar, AvatarFallback, initials } from "@buildx/ui/components/misc";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { adminNav } from "@/lib/nav";

export function AdminShell({
  user,
  badges,
  children,
}: {
  user: { id: string; name: string; email: string };
  badges: Record<string, number>;
  children: React.ReactNode;
}) {
  const access = useAccess();
  const nav: NavGroup[] = useMemo(
    () =>
      adminNav
        .map((g) => ({
          label: g.label,
          items: g.items
            .filter((i) => can(access, i.permission))
            .map((i) => ({ ...i, badge: badges[i.href] || undefined })),
        }))
        .filter((g) => g.items.length > 0),
    [access, badges],
  );
  const groups = nav.map((g) => ({
    heading: g.label,
    items: g.items.map((i) => ({
      id: i.href,
      label: i.title,
      icon: i.icon,
      href: i.href,
      shortcut: i.shortcut,
    })),
  }));
  const roles = access?.roles.map((r) => r.role.replace("_", " ")) ?? [];

  return (
    <AppShell
      brand={
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          Build<span className="text-accent-brand -ml-2">X</span>
          <Badge variant="muted">Admin</Badge>
        </Link>
      }
      nav={nav}
      topbar={
        <div className="flex flex-1 items-center justify-end gap-2">
          <CommandMenu groups={groups} />
          <LiveNotificationBell userId={user.id} />
          <ThemeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Account menu"
                className="rounded-full"
              >
                <Avatar className="size-8">
                  <AvatarFallback>{initials(user.name)}</AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel>
                <span className="block truncate">{user.name}</span>
                <span className="text-muted-foreground block truncate text-xs font-normal">
                  {user.email}
                </span>
                <span className="text-muted-foreground mt-1 block text-xs font-normal capitalize">
                  {roles.join(", ")}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <a href={process.env.NEXT_PUBLIC_APP_URL ?? "/"}>Open student portal</a>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <form action={`${process.env.NEXT_PUBLIC_APP_URL ?? ""}/auth/signout`} method="post">
                <DropdownMenuItem asChild>
                  <button type="submit" className="w-full">
                    <LogOut className="size-4" aria-hidden /> Sign out
                  </button>
                </DropdownMenuItem>
              </form>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      }
    >
      {children}
    </AppShell>
  );
}
