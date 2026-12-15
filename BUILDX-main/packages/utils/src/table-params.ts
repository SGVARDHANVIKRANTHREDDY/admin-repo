/**
 * URL contract shared by <DataTable> (client) and server queries:
 *   ?page=1&perPage=20&sort=created_at.desc&q=term&status=approved,published
 * Server pages call `parseTableParams(await searchParams)` and pass the result to a query.
 */
export type TableParams = {
  page: number;
  perPage: number;
  sort?: { id: string; desc: boolean };
  q?: string;
  filters: Record<string, string[]>;
};

export const TABLE_PAGE_SIZES = [10, 20, 50, 100] as const;
const RESERVED = new Set(["page", "perPage", "sort", "q", "view"]);

type RawParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export function parseTableParams(raw: RawParams, facetKeys: string[] = []): TableParams {
  const page = Math.max(1, Number.parseInt(first(raw.page) ?? "1", 10) || 1);
  const perPageRaw = Number.parseInt(first(raw.perPage) ?? "20", 10);
  const perPage = (TABLE_PAGE_SIZES as readonly number[]).includes(perPageRaw) ? perPageRaw : 20;
  const sortRaw = first(raw.sort);
  const [sortId, dir] = sortRaw?.split(".") ?? [];
  const sort =
    sortId && /^[a-z_]+$/.test(sortId) ? { id: sortId, desc: dir === "desc" } : undefined;
  const q = first(raw.q)?.trim() || undefined;
  const filters: Record<string, string[]> = {};
  for (const key of facetKeys) {
    if (RESERVED.has(key)) continue;
    const v = first(raw[key]);
    if (v) filters[key] = v.split(",").filter(Boolean);
  }
  return { page, perPage, sort, q, filters };
}

/** [from, to] inclusive range for Supabase `.range()`. */
export function tableRange({
  page,
  perPage,
}: Pick<TableParams, "page" | "perPage">): [number, number] {
  const from = (page - 1) * perPage;
  return [from, from + perPage - 1];
}
