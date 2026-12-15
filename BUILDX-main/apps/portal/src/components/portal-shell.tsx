"use client";

import { AppShell } from "@/components/blocks/app-shell";
import { CommandMenu } from "@/components/blocks/command-menu";
import { NotificationBell } from "@/components/blocks/notification-bell";
import { ThemeToggle } from "@/components/blocks/theme";
import type { BellNotification } from "@/components/blocks/notification-bell";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { portalNav } from "@/lib/nav";
import { firstError } from "@/lib/action-errors";
import { initials } from "@/lib/utils";
import { FilePlus2, LogOut, Search, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { markAllReadAction, markNotificationReadAction } from "@/app/(app)/notifications/actions";

export function PortalShell({
  children,
  user,
  notifications,
}: {
  children: React.ReactNode;
  user: { fullName: string; email: string; avatarUrl?: string | null };
  notifications: BellNotification[];
}) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const unreadCount = notifications.filter((notification) => !notification.readAt).length;
  const markAllRead = useAction(markAllReadAction, {
    onError: ({ error }) => toast.error(firstError(error) ?? "Could not update notifications."),
  });
  const markRead = useAction(markNotificationReadAction, {
    onError: ({ error }) => toast.error(firstError(error) ?? "Could not update notification."),
  });

  const groups = [
    {
      heading: "Actions",
      items: [
        {
          id: "new-project",
          label: "Upload a new project",
          icon: FilePlus2,
          href: "/projects/new",
          shortcut: "c p",
        },
        {
          id: "explore-projects",
          label: "Discover published projects",
          icon: Search,
          href: "/explore",
        },
      ],
    },
    ...portalNav.map((g) => ({
      heading: g.label,
      items: g.items.flatMap((i) =>
        i.children?.length
          ? i.children.map((c) => ({
              id: c.href,
              label: `${i.title}: ${c.title}`,
              icon: c.icon ?? i.icon,
              href: c.href,
            }))
          : [
              {
                id: i.href,
                label: i.title,
                icon: i.icon,
                href: i.href,
                shortcut: i.shortcut,
              },
            ],
      ),
    })),
  ];

  return (
    <AppShell
      brand={
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-lg text-xs font-extrabold">
            BX
          </span>
          <span>
            Build<span className="text-accent-brand">X</span>
          </span>
        </Link>
      }
      nav={portalNav}
      topbar={
        <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
          <form
            role="search"
            aria-label="Search projects"
            className="relative hidden max-w-xs min-w-0 flex-1 lg:block"
            onSubmit={(e) => {
              e.preventDefault();
              const q = searchQuery.trim();
              router.push(q ? `/explore?q=${encodeURIComponent(q)}` : "/explore");
            }}
          >
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
              aria-hidden
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects…"
              aria-label="Search projects"
              className="h-8 pl-8 text-sm"
            />
          </form>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <CommandMenu
              groups={groups}
              className="w-8 justify-center px-0 sm:w-36 sm:justify-start sm:px-2.5"
            />
            <Button asChild size="sm" className="hidden shrink-0 md:inline-flex">
              <Link href="/projects/new">
                <FilePlus2 className="size-4" aria-hidden /> Upload Project
              </Link>
            </Button>
            <NotificationBell
              items={notifications}
              unreadCount={unreadCount}
              onMarkAllRead={() => markAllRead.execute()}
              onItemClick={(id) => markRead.execute({ notificationId: id })}
              viewAllHref="/notifications"
            />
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
                    {user.avatarUrl ? (
                      <AvatarImage src={user.avatarUrl} alt={user.fullName} />
                    ) : null}
                    <AvatarFallback>{initials(user.fullName)}</AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate">
                  {user.fullName}
                  <span className="text-muted-foreground block truncate text-xs font-normal">
                    {user.email}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile">
                    <UserRound className="size-4" aria-hidden /> Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <button type="submit" form="signout-form" className="flex w-full items-center">
                    <LogOut className="size-4" aria-hidden /> Log out
                  </button>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <form id="signout-form" action="/auth/signout" method="post" className="hidden" />
          </div>
        </div>
      }
    >
      {children}
    </AppShell>
  );
}
