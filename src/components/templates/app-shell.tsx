import type { ReactNode } from "react";
import { useState } from "react";
import { Link } from "@/components/atoms/link";
import { Menu, Plus, Search } from "lucide-react";
import { BrandMark } from "@/components/atoms/brand-mark";
import { Sidebar } from "@/components/organisms/sidebar";
import { TooltipProvider } from "@/components/atoms/ui/tooltip";
import { Toaster } from "sonner";
import { RunsProvider } from "@/providers/runs-provider";
import { FactoryProvider } from "@/providers/factory-provider";
import { NotificationBell } from "@/components/molecules/notification-bell";
import { Button } from "@/components/atoms/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/atoms/ui/sheet";
import { CommandPalette, useCommandPalette } from "@/components/organisms/command-palette";
import { paths } from "@/lib/paths";

function ShellFrame({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const palette = useCommandPalette();

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <div className="flex min-h-screen bg-transparent">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:block">
          <Sidebar onSearch={() => palette.setOpen(true)} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border/80 bg-background/80 px-4 backdrop-blur-md lg:hidden">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-10"
              aria-label="Open menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-4" aria-hidden="true" />
            </Button>
            <Link href={paths.home} className="flex min-w-0 items-center gap-2">
              <BrandMark className="size-8" />
              <span className="truncate text-sm font-semibold tracking-tight">Plugin Factory</span>
            </Link>
            <div className="ml-auto flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-9"
                aria-label="Search"
                onClick={() => palette.setOpen(true)}
              >
                <Search className="size-4" aria-hidden="true" />
              </Button>
              <NotificationBell />
              <Button
                size="sm"
                className="h-9"
                nativeButton={false}
                render={<Link href={paths.newRequirement} />}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                New
              </Button>
            </div>
          </div>

          <main id="main" className="min-w-0 flex-1">
            {children}
          </main>
        </div>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-[min(20rem,90vw)] border-sidebar-border bg-sidebar p-0 text-sidebar-foreground [&_[data-slot=sheet-close]]:text-sidebar-foreground [&_[data-slot=sheet-close]]:hover:bg-sidebar-accent"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Menu</SheetTitle>
          </SheetHeader>
          <Sidebar
            onNavigate={() => setMobileOpen(false)}
            onSearch={() => palette.setOpen(true)}
          />
        </SheetContent>
      </Sheet>

      <CommandPalette open={palette.open} onOpenChange={palette.setOpen} />
      <Toaster richColors position="bottom-right" theme="system" closeButton />
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider delay={200}>
      <RunsProvider>
        <FactoryProvider>
          <ShellFrame>{children}</ShellFrame>
        </FactoryProvider>
      </RunsProvider>
    </TooltipProvider>
  );
}
