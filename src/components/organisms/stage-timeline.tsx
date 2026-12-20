import { Check, Circle, Loader2, SkipForward, X } from "lucide-react";
import type { Stage, StageKey } from "@/lib/types";
import { formatDuration } from "@/lib/status";
import { stageCopy, stageOrder } from "@/lib/copy";
import { stageIcon } from "@/lib/visuals";
import { cn } from "@/lib/utils";

function StageStatusIcon({ status }: { status: Stage["status"] }) {
  switch (status) {
    case "done":
      return <Check className="size-3.5" aria-hidden="true" />;
    case "running":
      return <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />;
    case "failed":
      return <X className="size-3.5" aria-hidden="true" />;
    case "skipped":
      return <SkipForward className="size-3.5" aria-hidden="true" />;
    default:
      return <Circle className="size-3" aria-hidden="true" />;
  }
}

const statusLabel: Record<Stage["status"], string> = {
  done: "Done",
  running: "In progress",
  failed: "Failed",
  pending: "Waiting",
  skipped: "Skipped",
};

function nodeClass(status: Stage["status"], isActive: boolean) {
  return cn(
    "flex size-9 items-center justify-center rounded-full border-2 transition-colors",
    status === "done" && "border-emerald-500 bg-emerald-500 text-white",
    status === "running" && "border-sky-500 bg-sky-500 text-white",
    status === "failed" && "border-red-500 bg-red-500 text-white",
    status === "skipped" && "border-border bg-muted text-muted-foreground",
    status === "pending" && "border-border bg-card text-muted-foreground",
    isActive && "ring-4 ring-primary/15"
  );
}

function connectorClass(status: Stage["status"]) {
  if (status === "done") return "bg-emerald-500/70";
  if (status === "running") return "bg-sky-500/50";
  if (status === "failed") return "bg-red-500/50";
  return "bg-border";
}

export function StageTimeline({
  stages,
  active,
  onSelect,
}: {
  stages: Stage[];
  active: StageKey;
  onSelect: (key: StageKey) => void;
}) {
  const byKey = Object.fromEntries(stages.map((s) => [s.key, s])) as Record<
    StageKey,
    Stage
  >;

  return (
    <>
    <ol className="hidden min-w-max items-start gap-0 overflow-x-auto px-2 py-3 [scrollbar-width:thin] sm:flex sm:min-w-0">
      {stageOrder.map((key, index) => {
        const stage = byKey[key];
        const isActive = active === key;
        const copy = stageCopy[key];
        const Icon = stageIcon[key];
        const previous = index > 0 ? byKey[stageOrder[index - 1]] : null;

        return (
          <li key={key} className="flex min-w-[7.75rem] flex-1 items-start">
            {index > 0 ? (
              <span
                className={cn(
                  "mt-[1.15rem] h-0.5 min-w-4 flex-1 rounded-full",
                  connectorClass(previous?.status ?? "pending")
                )}
                aria-hidden="true"
              />
            ) : (
              <span className="mt-[1.15rem] hidden min-w-2 sm:block" aria-hidden="true" />
            )}
            <button
              type="button"
              onClick={() => onSelect(key)}
              aria-current={isActive ? "step" : undefined}
              className={cn(
                "flex w-[6.4rem] shrink-0 flex-col items-center gap-1.5 rounded-xl px-1 py-1 text-center transition-colors sm:w-auto sm:flex-1",
                isActive ? "bg-primary/6" : "hover:bg-muted/50"
              )}
            >
              <span className={nodeClass(stage.status, isActive)}>
                {stage.status === "pending" ? (
                  <Icon className="size-3.5" aria-hidden="true" />
                ) : (
                  <StageStatusIcon status={stage.status} />
                )}
              </span>
              <span className="text-sm font-medium">{copy.short}</span>
              <span className="text-[11px] text-muted-foreground">
                {statusLabel[stage.status]}
                {stage.durationSec != null ? ` · ${formatDuration(stage.durationSec)}` : ""}
              </span>
            </button>
            {index === stageOrder.length - 1 ? (
              <span className="mt-[1.15rem] hidden min-w-2 sm:block" aria-hidden="true" />
            ) : null}
          </li>
        );
      })}
    </ol>
    <ol className="space-y-1 px-2 py-2 sm:hidden">
      {stageOrder.map((key) => {
        const stage = byKey[key];
        const isActive = active === key;
        const copy = stageCopy[key];
        return (
          <li key={key}>
            <button
              type="button"
              onClick={() => onSelect(key)}
              aria-current={isActive ? "step" : undefined}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm",
                isActive ? "bg-primary/6 font-medium" : "hover:bg-muted/50"
              )}
            >
              <span>{copy.short}</span>
              <span className="text-xs text-muted-foreground">
                {statusLabel[stage.status]}
                {stage.durationSec != null ? ` · ${formatDuration(stage.durationSec)}` : ""}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
    </>
  );
}
