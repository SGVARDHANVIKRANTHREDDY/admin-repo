import type { NavGroup } from "@buildx/ui/blocks/app-shell";
import type { Permission } from "@buildx/validators";
import {
  Activity,
  Award,
  BadgeCheck,
  Building2,
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  FileText,
  Flag,
  FolderTree,
  Gauge,
  GraduationCap,
  Handshake,
  Image,
  Inbox,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Mail,
  Megaphone,
  Plug,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  UsersRound,
} from "lucide-react";

type AdminNavItem = NavGroup["items"][number] & { permission: Permission };
type AdminNavGroup = { label: string; items: AdminNavItem[] };

/** Every admin module. Items are hidden unless the user holds `permission` (pages re-check server-side). */
export const adminNav: AdminNavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        title: "Dashboard",
        href: "/",
        icon: LayoutDashboard,
        permission: "dashboard:read",
        shortcut: "g d",
      },
      {
        title: "Reports",
        href: "/reports",
        icon: ChartColumn,
        permission: "reports:read",
        shortcut: "g r",
      },
    ],
  },
  {
    label: "Projects",
    items: [
      {
        title: "Approvals",
        href: "/approvals",
        icon: ClipboardCheck,
        permission: "projects:review",
        shortcut: "g a",
      },
      { title: "Showcase", href: "/showcase", icon: Sparkles, permission: "showcase:write" },
      { title: "Taxonomy", href: "/taxonomy", icon: FolderTree, permission: "taxonomy:write" },
    ],
  },
  {
    label: "People",
    items: [
      {
        title: "Students",
        href: "/students",
        icon: GraduationCap,
        permission: "students:read",
        shortcut: "g s",
      },
      { title: "Teams", href: "/teams", icon: UsersRound, permission: "teams:read" },
      { title: "Mentors", href: "/mentors", icon: Users, permission: "mentors:write" },
      {
        title: "Departments",
        href: "/departments",
        icon: Building2,
        permission: "departments:read",
      },
      { title: "Roles & access", href: "/roles", icon: ShieldCheck, permission: "roles:write" },
    ],
  },
  {
    label: "Engage",
    items: [
      {
        title: "Events",
        href: "/events",
        icon: CalendarDays,
        permission: "events:read",
        shortcut: "g e",
      },
      { title: "Content", href: "/content", icon: FileText, permission: "content:write" },
      {
        title: "Certificates",
        href: "/certificates",
        icon: Award,
        permission: "certificates:read",
        shortcut: "g c",
      },
      { title: "Badges", href: "/badges", icon: BadgeCheck, permission: "badges:write" },
    ],
  },
  {
    label: "Communication",
    items: [
      {
        title: "Support tickets",
        href: "/inbox",
        icon: Inbox,
        permission: "tickets:read",
        shortcut: "g i",
      },
      { title: "Broadcasts", href: "/broadcasts", icon: Megaphone, permission: "email:broadcast" },
      {
        title: "Email templates",
        href: "/email/templates",
        icon: Mail,
        permission: "email:templates",
      },
      {
        title: "Email settings",
        href: "/email/settings",
        icon: Settings,
        permission: "email:settings",
      },
    ],
  },
  {
    label: "CRM & support",
    items: [
      { title: "CRM", href: "/crm", icon: Handshake, permission: "crm:read" },
      {
        title: "Tickets",
        href: "/tickets",
        icon: LifeBuoy,
        permission: "tickets:read",
        shortcut: "g t",
      },
    ],
  },
  {
    label: "Platform",
    items: [
      { title: "Media", href: "/media", icon: Image, permission: "media:write" },
      { title: "Audit log", href: "/audit", icon: ScrollText, permission: "audit:read" },
      {
        title: "Integrations",
        href: "/integrations",
        icon: Plug,
        permission: "integrations:write",
      },
      { title: "API keys", href: "/api-keys", icon: KeyRound, permission: "api_keys:write" },
      {
        title: "Feature flags",
        href: "/feature-flags",
        icon: Flag,
        permission: "feature_flags:write",
      },
      { title: "Jobs & health", href: "/system", icon: Activity, permission: "system:read" },
      { title: "Settings", href: "/settings", icon: Gauge, permission: "settings:write" },
    ],
  },
];
