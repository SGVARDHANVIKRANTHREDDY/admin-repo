import * as React from "react";
import { Avatar, AvatarFallback, AvatarImage, initials } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export type TimelineItem = {
  id: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  at: string | Date;
  icon?: React.ReactNode;
  tone?: "default" | "success" | "warning" | "danger" | "info";
};

const toneClass: Record<NonNullable<TimelineItem["tone"]>, string> = {
  default: "bg-muted-foreground",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
};

function formatAt(at: string | Date) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(at),
  );
}

/** Vertical timeline (status history, contact timeline). */
export function Timeline({ items, className }: { items: TimelineItem[]; className?: string }) {
  return (
    <ol className={cn("relative space-y-6 border-l pl-6", className)}>
      {items.map((item) => (
        <li key={item.id} className="relative">
          <span
            className={cn(
              "ring-background absolute top-1.5 -left-[29px] flex size-2.5 rounded-full ring-4",
              toneClass[item.tone ?? "default"],
            )}
            aria-hidden
          />
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <p className="text-sm font-medium">{item.title}</p>
            <time
              className="text-muted-foreground text-xs"
              dateTime={new Date(item.at).toISOString()}
            >
              {formatAt(item.at)}
            </time>
          </div>
          {item.description ? (
            <div className="text-muted-foreground mt-1 text-sm">{item.description}</div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

export type Activity = {
  id: string;
  actor: { name: string; avatarUrl?: string | null };
  action: React.ReactNode;
  at: string | Date;
};

export function ActivityFeed({ items, className }: { items: Activity[]; className?: string }) {
  return (
    <ul className={cn("space-y-4", className)}>
      {items.map((a) => (
        <li key={a.id} className="flex gap-3">
          <Avatar className="size-7">
            {a.actor.avatarUrl ? <AvatarImage src={a.actor.avatarUrl} alt="" /> : null}
            <AvatarFallback>{initials(a.actor.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 text-sm">
            <p>
              <span className="font-medium">{a.actor.name}</span> {a.action}
            </p>
            <time className="text-muted-foreground text-xs">{formatAt(a.at)}</time>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function UserAvatarStack({
  users,
  max = 4,
  className,
}: {
  users: { id: string; name: string; avatarUrl?: string | null }[];
  max?: number;
  className?: string;
}) {
  const shown = users.slice(0, max);
  const rest = users.length - shown.length;
  return (
    <div className={cn("flex -space-x-2", className)}>
      {shown.map((u) => (
        <Avatar key={u.id} className="ring-background size-7 ring-2" title={u.name}>
          {u.avatarUrl ? <AvatarImage src={u.avatarUrl} alt={u.name} /> : null}
          <AvatarFallback>{initials(u.name)}</AvatarFallback>
        </Avatar>
      ))}
      {rest > 0 ? (
        <span className="bg-muted ring-background flex size-7 items-center justify-center rounded-full text-xs font-medium ring-2">
          +{rest}
        </span>
      ) : null}
    </div>
  );
}
