import { useLocation } from "react-router";
import { Link } from "@/components/atoms/link";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/atoms/ui/button";
import { BrandMark } from "@/components/atoms/brand-mark";
import { cn } from "@/lib/utils";
import { canSeeNavItem, isNavActive, observeNav, primaryNav, secondaryNav, type NavItem } from "@/lib/nav";
import { ThemeToggle } from "@/components/molecules/theme-toggle";
import { IdentitySwitcher } from "@/components/molecules/identity-switcher";
import { NotificationBell } from "@/components/molecules/notification-bell";
import { useFactory } from "@/providers/factory-provider";
import { paths } from "@/lib/paths";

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

export function Sidebar({
  onNavigate,
  onSearch,
}: {
  onNavigate?: () => void;
  onSearch?: () => void;
}) {
  const { can, plugins, selectedPluginId } = useFactory();
  const plugin = plugins.find((item) => item.id === selectedPluginId) ?? plugins[0];
  const observeItems = observeNav.filter((item) => canSeeNavItem(item.href, can));
  const setupItems = secondaryNav.filter((item) => canSeeNavItem(item.href, can));

  return (
    <div className="flex h-full flex-col text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-4 py-5">
        <BrandMark />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold tracking-tight">
            Plugin Factory
          </div>
          <div className="truncate text-xs text-sidebar-foreground/55">
            {plugin?.name ?? "FormFlow"} operations
          </div>
        </div>
        <div className="hidden lg:block">
          <NotificationBell />
        </div>
      </div>

      <div className="space-y-2 px-3 pb-3">
        <Button
          size="lg"
          className="h-10 w-full justify-start gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
          nativeButton={false}
          render={<Link href={paths.newRequirement} onClick={onNavigate} />}
        >
          <Plus className="size-4" aria-hidden="true" />
          Write a requirement
        </Button>
        <Button
          variant="outline"
          className="h-9 w-full justify-start gap-2 border-sidebar-border bg-sidebar-accent/30"
          onClick={() => {
            onSearch?.();
            onNavigate?.();
          }}
        >
          <Search className="size-4" aria-hidden="true" />
          Search
          <span className="ml-auto text-[11px] text-sidebar-foreground/50">⌘K</span>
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
        {observeItems.length > 0 ? (
          <div className="space-y-0.5">
            <p className="px-2.5 pb-1 text-[11px] font-medium tracking-wide text-sidebar-foreground/45 uppercase">
              Observe
            </p>
            {observeItems.map((item) => (
              <NavLink key={item.href} item={item} onNavigate={onNavigate} />
            ))}
          </div>
        ) : null}
        {setupItems.length > 0 ? (
          <div className="space-y-0.5">
            <p className="px-2.5 pb-1 text-[11px] font-medium tracking-wide text-sidebar-foreground/45 uppercase">
              Factory setup
            </p>
            {setupItems.map((item) => (
              <NavLink key={item.href} item={item} onNavigate={onNavigate} />
            ))}
          </div>
        ) : null}
      </nav>

      <div className="mt-auto space-y-3 border-t border-sidebar-border p-3">
        <IdentitySwitcher />
        <ThemeToggle />
        <p className="px-1 text-[11px] leading-relaxed text-sidebar-foreground/50">
          Preview identity switch. Production sign-in is not connected.
        </p>
      </div>
    </div>
  );
}
