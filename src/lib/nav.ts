import {
  Activity,
  BookOpen,
  FlaskConical,
  House,
  Inbox,
  LayoutDashboard,
  Library,
  ListOrdered,
  MessageSquareCode,
  Rocket,
  ScrollText,
  Shield,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
};

export const primaryNav: NavItem[] = [
  {
    href: "/",
    label: "Home",
    description: "What needs your attention",
    icon: House,
  },
  {
    href: "/requirements",
    label: "Requirements",
    description: "Changes being written, approved, and requested for a factory run",
    icon: ScrollText,
  },
  {
    href: "/incoming",
    label: "Incoming",
    description: "Tickets, email, and GitHub issues",
    icon: Inbox,
  },
  {
    href: "/queue",
    label: "Queue",
    description: "Factory runs: plan, checks, review, and merge",
    icon: ListOrdered,
  },
  {
    href: "/specs",
    label: "Specs",
    description: "How FormFlow works today",
    icon: Library,
  },
  {
    href: "/releases",
    label: "Releases",
    description: "Staging, WordPress.org, and rollback",
    icon: Rocket,
  },
];

export const observeNav: NavItem[] = [
  {
    href: "/performance",
    label: "Performance",
    description: "Quality, cost, and speed over time",
    icon: LayoutDashboard,
  },
  {
    href: "/traces",
    label: "Traces",
    description: "What happened on each factory run",
    icon: Activity,
  },
];

export const secondaryNav: NavItem[] = [
  {
    href: "/rules",
    label: "Safety rules",
    description: "Checks every change must pass",
    icon: BookOpen,
  },
  {
    href: "/prompts",
    label: "Instructions",
    description: "How the factory is told to work",
    icon: MessageSquareCode,
  },
  {
    href: "/evals",
    label: "Evals",
    description: "Replay golden requests before a pack ships",
    icon: FlaskConical,
  },
  {
    href: "/governance",
    label: "Governance",
    description: "People, security, cost, and audit",
    icon: Shield,
  },
];

export function isNavActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/requirements") {
    return (
      pathname === "/requirements" ||
      pathname.startsWith("/requirements/") ||
      pathname === "/change-specs" ||
      pathname.startsWith("/change-specs/")
    );
  }
  if (href === "/specs") {
    return (
      pathname === "/specs" ||
      pathname.startsWith("/specs/") ||
      pathname === "/knowledge" ||
      pathname.startsWith("/knowledge/")
    );
  }
  if (href === "/queue") {
    return (
      pathname === "/queue" ||
      pathname.startsWith("/queue/") ||
      pathname === "/requests" ||
      pathname.startsWith("/requests/") ||
      pathname === "/runs" ||
      pathname.startsWith("/runs/")
    );
  }
  if (href === "/performance") {
    return pathname === "/performance" || pathname === "/metrics";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function canSeeNavItem(
  href: string,
  can: (permission: import("./ops-types").FactoryPermission) => boolean
) {
  if (href === "/prompts") return can("edit_instructions") || can("run_evals") || can("review");
  if (href === "/evals") return can("run_evals") || can("promote_pack");
  if (href === "/traces") return can("operate_queue") || can("view_audit") || can("review");
  if (href === "/governance") return can("view_audit") || can("kill_switch");
  return true;
}
