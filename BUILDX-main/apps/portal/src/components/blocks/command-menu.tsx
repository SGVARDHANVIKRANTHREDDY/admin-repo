"use client";

import { Search, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useShortcuts } from "@/hooks/use-shortcuts";

export type CommandEntry = {
  id: string;
  label: string;
  icon?: LucideIcon;
  href?: string;
  shortcut?: string;
  keywords?: string[];
  onSelect?: () => void;
};
export type CommandGroupDef = { heading: string; items: CommandEntry[] };

/**
 * âŒ˜K palette + global shortcuts. Every entry with an `href` and a `shortcut` (e.g. "g p")
 * becomes a keyboard shortcut automatically. `?` opens the shortcut sheet.
 */
export function CommandMenu({
  groups,
  placeholder = "Search pages, people, projects or run an actionâ€¦",
  onSearch,
  className,
}: {
  groups: CommandGroupDef[];
  placeholder?: string;
  /** Optional async entity search (students, projectsâ€¦). */
  onSearch?: (q: string) => Promise<CommandEntry[]>;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [helpOpen, setHelpOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<CommandEntry[]>([]);

  const shortcutMap = React.useMemo(() => {
    const map: Record<string, () => void> = {
      "mod+k": () => setOpen((o) => !o),
      "?": () => setHelpOpen(true),
    };
    for (const g of groups)
      for (const item of g.items)
        if (item.shortcut && item.href) {
          const href = item.href;
          map[item.shortcut] = () => router.push(href);
        }
    return map;
  }, [groups, router]);
  useShortcuts(shortcutMap);

  React.useEffect(() => {
    if (!onSearch || query.trim().length < 2) {
      return;
    }
    const t = setTimeout(() => {
      onSearch(query)
        .then(setResults)
        .catch(() => setResults([]));
    }, 200);
    return () => clearTimeout(t);
  }, [query, onSearch]);

  const run = (item: CommandEntry) => {
    setOpen(false);
    if (item.onSelect) item.onSelect();
    else if (item.href) router.push(item.href);
  };

  return (
    <>
      <Button
        variant="outline"
        className={cn(
          "text-muted-foreground h-8 w-full max-w-sm justify-start gap-2 px-2.5",
          className,
        )}
        onClick={() => setOpen(true)}
      >
        <Search className="size-4 shrink-0" />
        <span className="hidden truncate text-sm sm:inline">Searchâ€¦</span>
        <kbd className="bg-muted ml-auto hidden rounded border px-1.5 font-mono text-[10px] sm:inline">
          âŒ˜K
        </kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder={placeholder} value={query} onValueChange={setQuery} />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
          {results.length ? (
            <CommandGroup heading="Results">
              {results.map((item) => (
                <CommandItem
                  key={item.id}
                  value={`${item.label} ${item.id}`}
                  onSelect={() => run(item)}
                >
                  {item.icon ? <item.icon /> : null}
                  {item.label}
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}
          {groups.map((g) => (
            <CommandGroup key={g.heading} heading={g.heading}>
              {g.items.map((item) => (
                <CommandItem
                  key={item.id}
                  value={[item.label, ...(item.keywords ?? [])].join(" ")}
                  onSelect={() => run(item)}
                >
                  {item.icon ? <item.icon /> : null}
                  {item.label}
                  {item.shortcut ? <CommandShortcut>{item.shortcut}</CommandShortcut> : null}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
          </DialogHeader>
          <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 text-sm">
            <dt>Command palette</dt>
            <dd>
              <kbd className="font-mono">âŒ˜K</kbd>
            </dd>
            <dt>Show shortcuts</dt>
            <dd>
              <kbd className="font-mono">?</kbd>
            </dd>
            {groups.flatMap((g) =>
              g.items
                .filter((i) => i.shortcut)
                .map((i) => (
                  <React.Fragment key={i.id}>
                    <dt>{i.label}</dt>
                    <dd>
                      <kbd className="font-mono">{i.shortcut}</kbd>
                    </dd>
                  </React.Fragment>
                )),
            )}
          </dl>
        </DialogContent>
      </Dialog>
    </>
  );
}
