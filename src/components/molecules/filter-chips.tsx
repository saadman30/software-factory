import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function FilterChips<T extends string>({
  value,
  onChange,
  items,
  label,
}: {
  value: T;
  onChange: (value: T) => void;
  items: Array<{ value: T; label: string; count?: number; icon?: ReactNode }>;
  label: string;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {items.map((item) => {
        const selected = value === item.value;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm transition-colors",
              selected
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card text-foreground hover:bg-muted"
            )}
          >
            {item.icon}
            {item.label}
            {item.count != null ? (
              <span className={cn("tabular-nums", selected ? "opacity-90" : "text-muted-foreground")}>
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
