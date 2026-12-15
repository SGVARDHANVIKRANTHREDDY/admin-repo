import { DepartmentCode, ProjectCategory } from "../types";

const CATEGORY_SLUG_MAP: Record<ProjectCategory, string> = {
  "AI/ML": "ai-ml",
  IoT: "iot",
  Cybersecurity: "cybersecurity",
  Healthcare: "healthcare",
  Sustainability: "sustainability",
  EdTech: "edtech",
  Robotics: "robotics",
  Software: "software",
  Hardware: "hardware",
  Web: "web",
};

const SLUG_TO_CATEGORY: Record<string, ProjectCategory> = Object.entries(CATEGORY_SLUG_MAP).reduce(
  (acc, [cat, slug]) => {
    acc[slug] = cat as ProjectCategory;
    acc[cat.toLowerCase()] = cat as ProjectCategory;
    return acc;
  },
  {} as Record<string, ProjectCategory>,
);

const VALID_DEPARTMENTS: DepartmentCode[] = [
  "CSM",
  "CSC",
  "CSD",
  "CSE",
  "IT",
  "EEE",
  "ECE",
  "MECH",
  "CIVIL",
];

export function categoryToSlug(category: ProjectCategory): string {
  return CATEGORY_SLUG_MAP[category];
}

export function slugToCategory(slug: string): ProjectCategory | null {
  const normalized = slug.trim().toLowerCase();
  if (normalized === "cyber-security" || normalized === "cyber security") {
    return "Cybersecurity";
  }
  return SLUG_TO_CATEGORY[normalized] ?? null;
}

export function slugToDepartment(slug: string): DepartmentCode | null {
  const upper = slug.trim().toUpperCase() as DepartmentCode;
  return VALID_DEPARTMENTS.includes(upper) ? upper : null;
}

export function parseProjectFiltersFromSearch(search: string): {
  departments: DepartmentCode[];
  categories: ProjectCategory[];
  query: string;
  sort: "views" | "likes" | "score";
} {
  const params = new URLSearchParams(search);
  const deptParam = params.get("department") ?? "";
  const catParam = params.get("category") ?? "";
  const query = params.get("q") ?? "";
  const sortParam = params.get("sort");

  const departments = deptParam
    .split(",")
    .map((s) => slugToDepartment(s))
    .filter((d): d is DepartmentCode => d !== null);

  const categories = catParam
    .split(",")
    .map((s) => slugToCategory(s))
    .filter((c): c is ProjectCategory => c !== null);

  const sort =
    sortParam === "likes" || sortParam === "score" || sortParam === "views" ? sortParam : "views";

  return { departments, categories, query, sort };
}

export function buildProjectsSearchString(filters: {
  departments?: DepartmentCode[];
  categories?: ProjectCategory[];
  query?: string;
  sort?: "views" | "likes" | "score";
}): string {
  const params = new URLSearchParams();
  if (filters.departments && filters.departments.length > 0) {
    params.set("department", filters.departments.map((d) => d.toLowerCase()).join(","));
  }
  if (filters.categories && filters.categories.length > 0) {
    params.set("category", filters.categories.map((c) => categoryToSlug(c)).join(","));
  }
  if (filters.query && filters.query.trim()) {
    params.set("q", filters.query.trim());
  }
  if (filters.sort && filters.sort !== "views") {
    params.set("sort", filters.sort);
  }
  const str = params.toString();
  return str ? `?${str}` : "";
}
