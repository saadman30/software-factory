import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  primary: "bg-primary/10 text-primary",
  muted: "bg-muted text-muted-foreground",
  amber: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  sky: "bg-sky-500/12 text-sky-800 dark:text-sky-300",
  emerald: "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300",
  red: "bg-red-500/12 text-red-800 dark:text-red-300",
} as const;

export function IconTile({
  children,
  tone = "primary",
  className,
}: {
  children: ReactNode;
  tone?: keyof typeof tones;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-lg",
        tones[tone],
        className
      )}
    >
      {children}
    </div>
  );
}
