import { Badge } from "@/components/atoms/ui/badge";
import {
  knowledgePhaseLabel,
  knowledgeStatusLabel,
} from "@/lib/knowledge";
import type { KnowledgeRequestPhase, KnowledgeStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

function tone(status: KnowledgeStatus | KnowledgeRequestPhase) {
  switch (status) {
    case "current":
    case "published":
      return "border-emerald-500/30 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300";
    case "proposed":
      return "border-sky-500/30 bg-sky-500/12 text-sky-800 dark:text-sky-300";
    case "draft":
      return "border-amber-500/30 bg-amber-500/15 text-amber-900 dark:text-amber-300";
    default:
      return "border-border bg-muted text-muted-foreground";
  }
}

export function KnowledgeStatusBadge({
  status,
  className,
}: {
  status: KnowledgeStatus | KnowledgeRequestPhase;
  className?: string;
}) {
  const label =
    status in knowledgePhaseLabel
      ? knowledgePhaseLabel[status as KnowledgeRequestPhase]
      : knowledgeStatusLabel[status as KnowledgeStatus];

  return (
    <Badge variant="outline" className={cn("h-6 gap-1 font-medium", tone(status), className)}>
      {label}
    </Badge>
  );
}
