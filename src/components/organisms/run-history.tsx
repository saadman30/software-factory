import { Link } from "@/components/atoms/link";
import { ArrowRight } from "lucide-react";
import { StatusBadge } from "@/components/molecules/status-badge";
import { RelativeTime } from "@/components/atoms/relative-time";
import { formatDuration, formatUsd } from "@/lib/status";
import { formatCount } from "@/lib/format";
import { runNumber } from "@/lib/requests";
import type { Run } from "@/lib/types";
import { cn } from "@/lib/utils";

export function RunHistory({
  runs,
  currentId,
  tab,
}: {
  runs: Run[];
  currentId: string;
  tab?: string;
}) {
  if (runs.length === 0) return null;

  const latest = runs[runs.length - 1];
  const viewingOlder = currentId !== latest.id;

  return (
    <section
      aria-labelledby="run-history-heading"
      className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-soft"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="run-history-heading" className="text-base font-semibold">
            Factory runs
          </h2>
          <p className="text-sm text-muted-foreground">
            {runs.length === 1
              ? "This request has been run once. A re-run starts another factory pass without creating a new request."
              : `This request has ${formatCount(runs.length, "factory run")}. Open a run to inspect that pass.`}
          </p>
        </div>
        <p className="text-xs text-muted-foreground tabular-nums">
          {formatCount(runs.length, "run")}
        </p>
      </div>

      {viewingOlder ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">
          You are looking at an earlier run.{" "}
          <Link
            href={tab ? `/queue/${latest.id}?tab=${tab}` : `/queue/${latest.id}`}
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            Open the latest run
          </Link>
          .
        </p>
      ) : null}

      <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {runs.map((run) => {
          const number = runNumber(runs, run.id);
          const selected = run.id === currentId;
          const isLatest = run.id === latest.id;
          const href = tab ? `/queue/${run.id}?tab=${tab}` : `/queue/${run.id}`;

          return (
            <li key={run.id}>
              <Link
                href={href}
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col gap-2 rounded-lg border px-3 py-3 transition-colors",
                  selected
                    ? "border-foreground bg-muted/40 ring-2 ring-foreground/10"
                    : "border-border bg-background hover:bg-muted/50"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">
                    Run {number}
                    {isLatest ? " · latest" : ""}
                  </span>
                  {selected ? (
                    <span className="text-[11px] font-medium text-muted-foreground">Viewing</span>
                  ) : (
                    <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  )}
                </div>
                <StatusBadge status={run.status} />
                <p className="text-xs text-muted-foreground">
                  Instructions v{run.promptVersion} · Rules v{run.rulesVersion}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatUsd(run.costUsd)} · {formatDuration(run.durationSec)} ·{" "}
                  <RelativeTime iso={run.createdAt} />
                </p>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function RunHistoryDots({ runs }: { runs: Run[] }) {
  if (runs.length <= 1) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span className="flex items-center gap-1" aria-hidden="true">
        {runs.map((run) => (
          <span
            key={run.id}
            className={cn(
              "size-2 rounded-full",
              run.status === "failed" && "bg-red-500",
              (run.status === "passed" || run.status === "merged" || run.status === "ready" || run.status === "awaiting_local_build") &&
                "bg-emerald-500",
              (run.status === "needs_human" ||
                run.status === "clarifying" ||
                run.status === "awaiting_plan" ||
                run.status === "paused" ||
                run.status === "draft") &&
                "bg-amber-500",
              (run.status === "planning" ||
                run.status === "generating" ||
                run.status === "verifying") &&
                "bg-sky-500",
              run.status === "cancelled" && "bg-red-500"
            )}
          />
        ))}
      </span>
      {formatCount(runs.length, "run")}
    </span>
  );
}
