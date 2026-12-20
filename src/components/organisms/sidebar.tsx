import { useLocation } from "react-router";
import { Link } from "@/components/atoms/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/atoms/ui/button";
import { BrandMark } from "@/components/atoms/brand-mark";
import { cn } from "@/lib/utils";
import { getPlugin } from "@/lib/data";
import { primaryNav, secondaryNav, isNavActive, type NavItem } from "@/lib/nav";
import { ThemeToggle } from "@/components/molecules/theme-toggle";
import { IdentitySwitcher } from "@/components/molecules/identity-switcher";
import { NotificationBell } from "@/components/molecules/notification-bell";

function NavLink({
  item,
  onNavigate,
}: {
  item: NavItem;
  onNavigate?: () => void;
}) {
  const { pathname } = useLocation();
  const active = isNavActive(pathname, item.href);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={item.description}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
        active
          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
          : "text-sidebar-foreground/65 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground"
      )}
    >
      {active ? (
        <span
          className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-copper"
          aria-hidden="true"
        />
      ) : null}
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const plugin = getPlugin();

  return (
    <div className="flex h-full flex-col text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-4 py-5">
        <BrandMark />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold tracking-tight">
            Plugin Factory
          </div>
          <div className="truncate text-xs text-sidebar-foreground/55">
            {plugin.name} operations
          </div>
        </div>
        <div className="hidden lg:block">
          <NotificationBell />
        </div>
      </div>

      <div className="px-3 pb-3">
        <Button
          size="lg"
          className="h-10 w-full justify-start gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
          nativeButton={false}
          render={<Link href="/new" onClick={onNavigate} />}
        >
          <Plus className="size-4" aria-hidden="true" />
          New request
        </Button>
      </div>

      <nav aria-label="Primary" className="flex flex-1 flex-col gap-4 overflow-y-auto px-2 pb-4">
        <div className="space-y-0.5">
          <p className="px-2.5 pb-1 text-[11px] font-medium tracking-wide text-sidebar-foreground/45 uppercase">
            Work
          </p>
          {primaryNav.map((item) => (
            <NavLink key={item.href} item={item} onNavigate={onNavigate} />
          ))}
        </div>
        <div className="space-y-0.5">
          <p className="px-2.5 pb-1 text-[11px] font-medium tracking-wide text-sidebar-foreground/45 uppercase">
            Factory setup
          </p>
          {secondaryNav.map((item) => (
            <NavLink key={item.href} item={item} onNavigate={onNavigate} />
          ))}
        </div>
      </nav>

      <div className="mt-auto space-y-3 border-t border-sidebar-border p-3">
        <IdentitySwitcher />
        <ThemeToggle />
        <p className="px-1 text-[11px] leading-relaxed text-sidebar-foreground/50">
          Preview only. Changes stay in this session.
        </p>
      </div>
    </div>
  );
}
