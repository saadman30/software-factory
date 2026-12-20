import { Badge } from "@/components/atoms/ui/badge";
import type { SpanStatusCode } from "@/lib/types";
import { cn } from "@/lib/utils";

const copy: Record<SpanStatusCode, { label: string; className: string }> = {
  OK: {
    label: "Passed",
    className:
      "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30",
  },
  ERROR: {
    label: "Failed",
    className: "bg-red-500/12 text-red-800 dark:text-red-300 border-red-500/30",
  },
  UNSET: {
    label: "Running",
    className: "bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/30",
  },
};

export function SpanStatusBadge({
  status,
  className,
}: {
  status: SpanStatusCode;
  className?: string;
}) {
  const item = copy[status];
  return (
    <Badge variant="outline" className={cn("h-6 font-medium", item.className, className)}>
      {item.label}
    </Badge>
  );
}
