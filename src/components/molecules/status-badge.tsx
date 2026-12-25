import { Badge } from "@/components/atoms/ui/badge";
import {
  runStatusClass,
  runStatusLabel,
  specStatusClass,
  specStatusLabel,
} from "@/lib/status";
import type { RunStatus, SpecStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { runStatusIcon, specStatusIcon } from "@/lib/visuals";

function isRunStatus(status: RunStatus | SpecStatus): status is RunStatus {
  if (status === "draft" || status === "merged") return false;
  return status in runStatusLabel;
}

export function StatusBadge({
  status,
  className,
}: {
  status: RunStatus | SpecStatus;
  className?: string;
}) {
  const run = isRunStatus(status);
  const label = run ? runStatusLabel[status] : specStatusLabel[status];
  const color = run ? runStatusClass(status) : specStatusClass(status);
  const Icon = run ? runStatusIcon[status] : specStatusIcon[status];

  return (
    <Badge
      variant="outline"
      className={cn("h-6 gap-1 font-medium", color, className)}
    >
      <Icon className="size-3" aria-hidden="true" />
      {label}
    </Badge>
  );
}
