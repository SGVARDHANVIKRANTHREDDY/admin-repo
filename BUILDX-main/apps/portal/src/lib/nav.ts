import type { NavGroup } from "@/components/blocks/app-shell";
import {
  Award,
  Bell,
  CalendarDays,
  Compass,
  FilePlus2,
  FolderKanban,
  GraduationCap,
  House,
  LifeBuoy,
  Mail,
  Settings,
  Sparkles,
  Trophy,
  Wrench,
  UserCog,
  Users,
} from "lucide-react";

export const portalNav: NavGroup[] = [
  {
    label: "Build",
    items: [
      { title: "Home", href: "/", icon: House, shortcut: "g h" },
      { title: "Explore Projects", href: "/explore", icon: Compass, shortcut: "g x" },
      { title: "Upload Project", href: "/projects/new", icon: FilePlus2, shortcut: "c p" },
      { title: "Your Projects", href: "/projects", icon: FolderKanban, shortcut: "g p" },
      { title: "Teams", href: "/teams", icon: Users, shortcut: "g t" },
    ],
  },
  {
    label: "Grow",
    items: [
      { title: "Guidance", href: "/guidance", icon: LifeBuoy, shortcut: "g u" },
      { title: "Networking", href: "/network", icon: Sparkles, shortcut: "g n" },
      { title: "Events", href: "/events", icon: CalendarDays, shortcut: "g e" },
      { title: "Certificates", href: "/certificates", icon: Award, shortcut: "g c" },
    ],
  },
  {
    label: "You",
    items: [
      { title: "Notifications", href: "/notifications", icon: Bell, shortcut: "g i" },
      {
        title: "Settings",
        href: "/settings",
        icon: Settings,
        shortcut: "g s",
        children: [
          { title: "Edit Profile", href: "/settings/profile", icon: UserCog },
          { title: "Education", href: "/education", icon: GraduationCap },
          { title: "Skills", href: "/skills", icon: Wrench },
          { title: "Achievements", href: "/achievements", icon: Trophy },
          { title: "Contact", href: "/settings/contact", icon: Mail },
        ],
      },
    ],
  },
];
