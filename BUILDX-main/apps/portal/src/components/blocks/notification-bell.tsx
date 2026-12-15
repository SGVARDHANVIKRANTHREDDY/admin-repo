"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/overlay";
import { cn } from "@/lib/utils";

export type BellNotification = {
  id: string;
  title: string;
  body?: string | null;
  href?: string | null;
  readAt?: string | null;
  createdAt: string;
};

/** Presentational bell. Data + realtime come from `@buildx/notifications/client`. */
export function NotificationBell({
  items,
  unreadCount,
  onMarkAllRead,
  onItemClick,
  viewAllHref = "/notifications",
}: {
  items: BellNotification[];
  unreadCount: number;
  onMarkAllRead?: () => void;
  onItemClick?: (id: string) => void;
  viewAllHref?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={`Notifications (${unreadCount} unread)`}
        >
          <Bell />
          {unreadCount > 0 ? (
            <span className="bg-danger text-danger-foreground absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-4 font-semibold">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <p className="text-sm font-semibold">Notifications</p>
          {onMarkAllRead && unreadCount > 0 ? (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-primary text-xs hover:underline"
            >
              Mark all read
            </button>
          ) : null}
        </div>
        <ul className="max-h-96 overflow-y-auto" aria-live="polite">
          {items.length === 0 ? (
            <li className="text-muted-foreground px-4 py-8 text-center text-sm">
              You&apos;re all caught up.
            </li>
          ) : (
            items.map((n) => {
              const content = (
                <>
                  <p className={cn("text-sm", !n.readAt && "font-medium")}>{n.title}</p>
                  {n.body ? (
                    <p className="text-muted-foreground line-clamp-2 text-xs">{n.body}</p>
                  ) : null}
                </>
              );
              return (
                <li
                  key={n.id}
                  className={cn("border-b last:border-0", !n.readAt && "bg-accent/40")}
                >
                  {n.href ? (
                    <Link
                      href={n.href}
                      onClick={() => onItemClick?.(n.id)}
                      className="hover:bg-accent block px-4 py-3"
                    >
                      {content}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onItemClick?.(n.id)}
                      className="hover:bg-accent block w-full px-4 py-3 text-left"
                    >
                      {content}
                    </button>
                  )}
                </li>
              );
            })
          )}
        </ul>
        <div className="border-t px-4 py-2 text-center">
          <Link href={viewAllHref} className="text-primary text-xs hover:underline">
            View all
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
