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
    href: "/runs",
    label: "Requests",
    description: "Changes moving through the factory",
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
    description: "What the factory is doing now",
    icon: ListOrdered,
  },
  {
    href: "/knowledge",
    label: "Knowledge",
    description: "Learn FormFlow, then write and run a change spec",
    icon: Library,
  },
  {
    href: "/releases",
    label: "Releases",
    description: "Staging, WordPress.org, and rollback",
    icon: Rocket,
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
    href: "/metrics",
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
  {
    href: "/governance",
    label: "Governance",
    description: "People, security, cost, and audit",
    icon: Shield,
  },
];

export function isNavActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
