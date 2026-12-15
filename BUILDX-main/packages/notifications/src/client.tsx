"use client";

import { createClient } from "@buildx/db/client";
import { type BellNotification, NotificationBell } from "@buildx/ui/blocks/notification-bell";
import { toast } from "@buildx/ui/components/sonner";
import * as React from "react";

type Row = {
  id: string;
  title: string;
  message: string | null;
  related_table: string | null;
  related_record_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
};

function toBell(row: Row): BellNotification {
  let href: string | null = null;
  if (row.related_table === "projects" && row.related_record_id) {
    href = `/approvals/${encodeURIComponent(row.related_record_id)}`;
  } else if (row.related_table === "buildx_support_tickets" && row.related_record_id) {
    href = `/inbox/${encodeURIComponent(row.related_record_id)}`;
  } else if (row.related_table === "buildx_events" && row.related_record_id) {
    href = `/events/${encodeURIComponent(row.related_record_id)}`;
  }
  return {
    id: row.id,
    title: row.title,
    body: row.message,
    href,
    readAt: row.is_read ? (row.read_at ?? row.created_at) : null,
    createdAt: row.created_at,
  };
}

/** Live notifications for the signed-in user via Supabase Realtime (RLS limits rows to the user). */
export function useNotifications(userId: string, limit = 20) {
  const supabase = React.useMemo(() => createClient(), []);
  const [items, setItems] = React.useState<BellNotification[]>([]);

  React.useEffect(() => {
    let active = true;
    void supabase
      .from("buildx_notifications")
      .select("id, title, message, related_table, related_record_id, is_read, read_at, created_at")
      .eq("recipient_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          toast.error(`Could not load notifications: ${error.message}`);
          return;
        }
        setItems((data ?? []).map(toBell));
      });

    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "buildx_notifications",
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as Row;
          setItems((prev) => [toBell(row), ...prev].slice(0, limit));
          toast(row.title, { description: row.message ?? undefined });
        },
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          toast.error("Live notifications could not be connected.");
        }
      });

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [supabase, userId, limit]);

  const markRead = React.useCallback(
    async (id: string) => {
      const readAt = new Date().toISOString();
      const { data, error } = await supabase
        .from("buildx_notifications")
        .update({ is_read: true, read_at: readAt })
        .eq("id", id)
        .eq("recipient_id", userId)
        .select("id")
        .maybeSingle();
      if (error) {
        toast.error(`Could not mark notification as read: ${error.message}`);
        return;
      }
      if (!data) {
        toast.error("Notification was not found or is not accessible.");
        return;
      }
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, readAt } : n)));
    },
    [supabase, userId],
  );

  const markAllRead = React.useCallback(async () => {
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("buildx_notifications")
      .update({ is_read: true, read_at: now })
      .eq("recipient_id", userId)
      .eq("is_read", false);
    if (error) {
      toast.error(`Could not mark notifications as read: ${error.message}`);
      return;
    }
    setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? now })));
  }, [supabase, userId]);

  return { items, unreadCount: items.filter((n) => !n.readAt).length, markRead, markAllRead };
}

/** Drop-in bell for app topbars. */
export function LiveNotificationBell({
  userId,
  viewAllHref,
}: {
  userId: string;
  viewAllHref?: string;
}) {
  const { items, unreadCount, markRead, markAllRead } = useNotifications(userId);
  return (
    <NotificationBell
      items={items}
      unreadCount={unreadCount}
      onItemClick={markRead}
      onMarkAllRead={markAllRead}
      viewAllHref={viewAllHref}
    />
  );
}
