"use client";

import * as React from "react";
import { cn } from "../lib/utils";

export type KanbanColumn<T> = { id: string; title: string; items: T[] };

/**
 * Lightweight, dependency-free Kanban board using native drag-and-drop.
 * Keyboard users move cards via the card's own actions (provide them in renderCard).
 */
export function KanbanBoard<T extends { id: string }>({
  columns,
  renderCard,
  onMove,
  className,
}: {
  columns: KanbanColumn<T>[];
  renderCard: (item: T) => React.ReactNode;
  onMove?: (itemId: string, toColumnId: string) => void;
  className?: string;
}) {
  const [over, setOver] = React.useState<string | null>(null);
  return (
    <div className={cn("flex gap-4 overflow-x-auto pb-2", className)}>
      {columns.map((col) => (
        <section
          key={col.id}
          aria-label={col.title}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(col.id);
          }}
          onDragLeave={() => setOver(null)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(null);
            const id = e.dataTransfer.getData("text/plain");
            if (id) onMove?.(id, col.id);
          }}
          className={cn(
            "bg-muted/40 flex w-72 shrink-0 flex-col gap-2 rounded-xl border p-2 transition-colors",
            over === col.id && "border-primary bg-accent",
          )}
        >
          <header className="flex items-center justify-between px-1.5 py-1">
            <h3 className="text-sm font-semibold">{col.title}</h3>
            <span className="text-muted-foreground text-xs tabular-nums">{col.items.length}</span>
          </header>
          {col.items.map((item) => (
            <div
              key={item.id}
              draggable={!!onMove}
              onDragStart={(e) => e.dataTransfer.setData("text/plain", item.id)}
              className="bg-card shadow-card cursor-grab rounded-lg border p-3 active:cursor-grabbing"
            >
              {renderCard(item)}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
