"use client";

import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  type RowSelectionState,
  type SortingState,
  useReactTable,
  type VisibilityState,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  ListFilter,
  X,
} from "lucide-react";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import * as React from "react";
import { Button } from "../components/button";
import { Checkbox } from "../components/checkbox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/dropdown-menu";
import { Input } from "../components/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/table";
import { TABLE_PAGE_SIZES } from "@buildx/utils";
import { cn } from "../lib/utils";
import { EmptyState } from "./states";

export type Facet = { key: string; title: string; options: { label: string; value: string }[] };
type SavedView = { name: string; query: string };

function toCsv<T>(rows: T[], columns: ColumnDef<T, unknown>[]) {
  const cols = columns.filter(
    (c): c is ColumnDef<T, unknown> & { accessorKey: string } =>
      "accessorKey" in c && typeof c.accessorKey === "string",
  );
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = cols
    .map((c) => esc(typeof c.header === "string" ? c.header : c.accessorKey))
    .join(",");
  const body = rows.map((r) =>
    cols.map((c) => esc((r as Record<string, unknown>)[c.accessorKey])).join(","),
  );
  return [header, ...body].join("\n");
}

/**
 * The one table used by every list in admin + portal.
 * Server-driven: pagination, sorting, search and facets live in the URL (see lib/table-params).
 */
export function DataTable<T>({
  tableId,
  columns,
  data,
  rowCount,
  getRowId,
  facets = [],
  searchPlaceholder = "Search…",
  bulkActions,
  toolbar,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  onRowClick,
}: {
  /** Unique id used for saved views + column visibility persistence. */
  tableId: string;
  columns: ColumnDef<T, unknown>[];
  data: T[];
  rowCount: number;
  getRowId: (row: T) => string;
  facets?: Facet[];
  searchPlaceholder?: string;
  bulkActions?: (rows: T[], clear: () => void) => React.ReactNode;
  toolbar?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
}) {
  const facetParsers = Object.fromEntries(facets.map((f) => [f.key, parseAsString]));
  const [state, setState] = useQueryStates(
    {
      page: parseAsInteger.withDefault(1),
      perPage: parseAsInteger.withDefault(20),
      sort: parseAsString,
      q: parseAsString,
      ...facetParsers,
    },
    { shallow: false, history: "replace" },
  );
  const page = state.page as number;
  const perPage = state.perPage as number;
  const pageCount = Math.max(1, Math.ceil(rowCount / perPage));

  const sorting: SortingState = React.useMemo(() => {
    const s = state.sort as string | null;
    if (!s) return [];
    const [id, dir] = s.split(".");
    return id ? [{ id, desc: dir === "desc" }] : [];
  }, [state.sort]);

  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [visibility, setVisibility] = React.useState<VisibilityState>({});
  const [search, setSearch] = React.useState((state.q as string | null) ?? "");
  const [views, setViews] = React.useState<SavedView[]>([]);
  const storageKey = `bx:table:${tableId}`;

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { visibility?: VisibilityState; views?: SavedView[] };
        setVisibility(parsed.visibility ?? {});
        setViews(parsed.views ?? []);
      }
    } catch {
      /* ignore */
    }
  }, [storageKey]);

  const persist = React.useCallback(
    (next: { visibility?: VisibilityState; views?: SavedView[] }) => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify({ visibility, views, ...next }));
      } catch {
        /* ignore */
      }
    },
    [storageKey, visibility, views],
  );

  React.useEffect(() => {
    const t = setTimeout(() => {
      if ((state.q ?? "") !== search) void setState({ q: search || null, page: 1 });
    }, 300);
    return () => clearTimeout(t);
  }, [search, state.q, setState]);

  const selectColumn: ColumnDef<T, unknown> = {
    id: "__select",
    enableSorting: false,
    enableHiding: false,
    header: ({ table }) => (
      <Checkbox
        aria-label="Select all rows on this page"
        checked={
          table.getIsAllPageRowsSelected()
            ? true
            : table.getIsSomePageRowsSelected()
              ? "indeterminate"
              : false
        }
        onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label="Select row"
        checked={row.getIsSelected()}
        onClick={(e) => e.stopPropagation()}
        onCheckedChange={(v) => row.toggleSelected(!!v)}
      />
    ),
  };

  const table = useReactTable({
    data,
    columns: bulkActions ? [selectColumn, ...columns] : columns,
    getRowId,
    rowCount,
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    state: {
      sorting,
      rowSelection,
      columnVisibility: visibility,
      pagination: { pageIndex: page - 1, pageSize: perPage },
    },
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === "function" ? updater(visibility) : updater;
      setVisibility(next);
      persist({ visibility: next });
    },
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater;
      const s = next[0];
      void setState({ sort: s ? `${s.id}.${s.desc ? "desc" : "asc"}` : null, page: 1 });
    },
    getCoreRowModel: getCoreRowModel(),
  });

  const selected = table.getSelectedRowModel().rows.map((r) => r.original);
  const facetState = state as Record<string, unknown>; // facet keys are dynamic
  const activeFacetCount = facets.filter((f) => facetState[f.key]).length;

  const exportCsv = () => {
    const blob = new Blob([toCsv(data, columns)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${tableId}-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveView = () => {
    const name = window.prompt("Name this view");
    if (!name) return;
    const next = [...views.filter((v) => v.name !== name), { name, query: window.location.search }];
    setViews(next);
    persist({ views: next });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="h-8 w-full sm:w-64"
        />
        {facets.map((f) => {
          const current = ((facetState[f.key] as string | null) ?? "").split(",").filter(Boolean);
          return (
            <DropdownMenu key={f.key}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={cn("border-dashed", current.length && "border-solid")}
                >
                  <ListFilter />
                  {f.title}
                  {current.length ? (
                    <span className="bg-secondary rounded px-1 text-xs">{current.length}</span>
                  ) : null}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-52">
                <DropdownMenuLabel>{f.title}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {f.options.map((o) => (
                  <DropdownMenuCheckboxItem
                    key={o.value}
                    checked={current.includes(o.value)}
                    onSelect={(e) => e.preventDefault()}
                    onCheckedChange={(checked) => {
                      const next = checked
                        ? [...current, o.value]
                        : current.filter((v) => v !== o.value);
                      void setState({ [f.key]: next.length ? next.join(",") : null, page: 1 });
                    }}
                  >
                    {o.label}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        })}
        {activeFacetCount > 0 || state.q ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              void setState({
                q: null,
                page: 1,
                ...Object.fromEntries(facets.map((f) => [f.key, null])),
              });
            }}
          >
            Reset <X />
          </Button>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          {toolbar}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" aria-label="Saved views">
                <Bookmark />
                Views
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onSelect={saveView}>Save current view…</DropdownMenuItem>
              {views.length ? <DropdownMenuSeparator /> : null}
              {views.map((v) => (
                <DropdownMenuItem
                  key={v.name}
                  onSelect={() => window.location.assign(v.query || "?")}
                >
                  {v.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" aria-label="Toggle columns">
                <Columns3 />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {table
                .getAllLeafColumns()
                .filter((c) => c.getCanHide())
                .map((c) => (
                  <DropdownMenuCheckboxItem
                    key={c.id}
                    checked={c.getIsVisible()}
                    onSelect={(e) => e.preventDefault()}
                    onCheckedChange={(v) => c.toggleVisibility(!!v)}
                  >
                    {typeof c.columnDef.header === "string" ? c.columnDef.header : c.id}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" size="sm" onClick={exportCsv} aria-label="Export CSV">
            <Download />
          </Button>
        </div>
      </div>

      {bulkActions && selected.length > 0 ? (
        <div className="bg-accent/50 flex items-center gap-3 rounded-lg border px-3 py-2 text-sm">
          <span className="font-medium">{selected.length} selected</span>
          <div className="flex flex-wrap gap-2">
            {bulkActions(selected, () => setRowSelection({}))}
          </div>
        </div>
      ) : null}

      <div className="bg-card overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="hover:bg-transparent">
                {hg.headers.map((h) => {
                  const sorted = h.column.getIsSorted();
                  return (
                    <TableHead
                      key={h.id}
                      aria-sort={
                        sorted ? (sorted === "desc" ? "descending" : "ascending") : undefined
                      }
                    >
                      {h.isPlaceholder ? null : h.column.getCanSort() ? (
                        <button
                          type="button"
                          className="hover:text-foreground inline-flex items-center gap-1 uppercase"
                          onClick={h.column.getToggleSortingHandler()}
                        >
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {sorted === "asc" ? (
                            <ArrowUp className="size-3" />
                          ) : sorted === "desc" ? (
                            <ArrowDown className="size-3" />
                          ) : (
                            <ArrowUpDown className="size-3 opacity-40" />
                          )}
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() ? "selected" : undefined}
                  className={cn(onRowClick && "cursor-pointer")}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={table.getVisibleLeafColumns().length} className="p-4">
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription}
                    className="border-0"
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-3 text-sm">
        <span className="tabular-nums">
          {rowCount === 0
            ? "0 results"
            : `${(page - 1) * perPage + 1}–${Math.min(page * perPage, rowCount)} of ${rowCount}`}
        </span>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2">
            Rows
            <select
              className="bg-background h-8 rounded-md border px-2 text-sm"
              value={perPage}
              onChange={(e) => void setState({ perPage: Number(e.target.value), page: 1 })}
            >
              {TABLE_PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            disabled={page <= 1}
            onClick={() => void setState({ page: page - 1 })}
            aria-label="Previous page"
          >
            <ChevronLeft />
          </Button>
          <span className="tabular-nums">
            {page} / {pageCount}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            disabled={page >= pageCount}
            onClick={() => void setState({ page: page + 1 })}
            aria-label="Next page"
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
