import { useTheme } from "@/providers/theme-provider";
import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/atoms/ui/button";

function useIsClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

const order = ["light", "dark", "system"] as const;

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isClient = useIsClient();
  const current = isClient ? theme ?? "light" : "light";
  const next = order[(order.indexOf(current as (typeof order)[number]) + 1) % order.length];

  const label =
    current === "dark" ? "Dark" : current === "system" ? "System" : "Light";
  const Icon = current === "dark" ? Moon : current === "system" ? Monitor : Sun;

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-9 w-full justify-start gap-2 border border-sidebar-border bg-sidebar-accent/40 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
      onClick={() => setTheme(next)}
      aria-label={`Theme: ${label}. Switch to ${next} theme.`}
    >
      <Icon className="size-4" aria-hidden="true" />
      {label} theme
    </Button>
  );
}
