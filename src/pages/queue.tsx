import { useState } from "react";
import { Link } from "@/components/atoms/link";
import { ListOrdered, Pause, Play, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { Button } from "@/components/atoms/ui/button";
import { StatusBadge } from "@/components/molecules/status-badge";
import { PersonAvatar } from "@/components/atoms/person-avatar";
import { IconTile } from "@/components/atoms/icon-tile";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";
import { PluginScope } from "@/components/molecules/plugin-scope";
import { useRuns } from "@/providers/runs-provider";
import { useFactory } from "@/providers/factory-provider";
import { groupRequests } from "@/lib/requests";
import { buildRunOps, slaLabel } from "@/lib/ops";
import { paths } from "@/lib/paths";
import { isFactoryRun } from "@/lib/workflow";
import type { Run } from "@/lib/types";

const RUNNING = ["planning", "generating", "verifying", "paused"];
const NEEDS_PERSON = ["awaiting_plan", "awaiting_local_build", "passed", "needs_human", "failed"];
const CONCURRENCY = 3;

export function QueuePage() {
  return (
    <PluginScope title="Queue">
      <QueueBody />
    </PluginScope>
  );
}

function QueueBody() {
  const { runs, pauseRun, resumeRun, cancelRun } = useRuns();
  const { can, recordAudit, factoryStopped } = useFactory();
  const [cancelId, setCancelId] = useState<string | null>(null);
  const latest = groupRequests(runs.filter(isFactoryRun)).map((group) => group.latest);
  const running = latest.filter((run) => RUNNING.includes(run.status));
  const needsPerson = latest.filter((run) => NEEDS_PERSON.includes(run.status));
  const ended = latest.filter((run) => run.status === "merged" || run.status === "cancelled");

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Work"
          title="Queue"
          description="Open a factory run here for the plan, checks, review, and merge."
          icon={<ListOrdered className="size-5" aria-hidden="true" />}
        />
      }
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Running" value={String(running.length)} hint={`Concurrency ${CONCURRENCY}`} />
        <Stat label="Needs a person" value={String(needsPerson.length)} hint="Plan, review, or a decision" />
        <Stat label="Factory" value={factoryStopped ? "Stopped" : "Running"} hint="Kill switch lives in Governance" />
      </div>

      <QueueSection
        title="Needs a person"
        runs={needsPerson}
        empty="Nothing is waiting on a person."
        canOperate={can("operate_queue")}
        onPause={(id) => {
          pauseRun(id);
          recordAudit("Paused run", id, "Queue pause");
        }}
        onResume={(id) => {
          resumeRun(id);
          recordAudit("Resumed run", id, "Queue resume");
        }}
        onCancel={setCancelId}
      />
      <QueueSection
        title="Running"
        runs={running}
        empty="Nothing is running."
        canOperate={can("operate_queue")}
        onPause={(id) => {
          pauseRun(id);
          recordAudit("Paused run", id, "Queue pause");
        }}
        onResume={(id) => {
          resumeRun(id);
          recordAudit("Resumed run", id, "Queue resume");
        }}
        onCancel={setCancelId}
      />
      <QueueSection
        title="Ended"
        runs={ended}
        empty="No factory runs have ended yet."
        canOperate={can("operate_queue")}
        ended
        onPause={() => undefined}
        onResume={() => undefined}
        onCancel={setCancelId}
      />

      <ConfirmDialog
        open={cancelId !== null}
        title="Cancel this factory run?"
        description="The factory will stop this run. The requirement returns to Requirements."
        confirmLabel="Cancel run"
        tone="destructive"
        onOpenChange={(open) => !open && setCancelId(null)}
        onConfirm={() => {
          if (!cancelId) return;
          cancelRun(cancelId);
          recordAudit("Cancelled run", cancelId, "Queue cancel");
          toast.message("Factory run cancelled");
        }}
      />
    </PageTemplate>
  );
}

function QueueSection({
  title,
  runs,
  empty,
  canOperate,
  ended,
  onPause,
  onResume,
  onCancel,
}: {
  title: string;
  runs: Run[];
  empty: string;
  canOperate: boolean;
  ended?: boolean;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
}) {
  const { runs: catalog } = useRuns();
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {runs.length === 0 ? (
        <p className="rounded-xl border border-border bg-card px-4 py-6 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-border bg-card">
          {runs.map((run, index) => {
            const ops = buildRunOps(run, catalog, catalog);
            const sla = slaLabel(run, ops.slaHours);
            const waitReason = ended
              ? run.status === "merged"
                ? "Merged"
                : run.status === "cancelled"
                  ? "Cancelled"
                  : "Checks failed"
              : run.status === "paused"
                ? "Paused by a person"
                : run.status === "awaiting_plan"
                  ? "Waiting for plan approval"
                  : run.status === "awaiting_local_build"
                    ? "Ready for local Codex or Cursor build"
                  : run.status === "passed"
                    ? "Ready for review"
                    : run.status === "needs_human"
                      ? "Needs a decision"
                      : run.status === "failed"
                        ? "Checks failed"
                        : "Running now";
            return (
              <li key={run.id} className={index > 0 ? "border-t border-border" : ""}>
                <div className="flex flex-col gap-3 px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
                  <Link href={paths.queueRun(run.id)} className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{run.title}</span>
                      <StatusBadge status={run.status} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <PersonAvatar name={ops.owner} />
                      <span>{ops.owner}</span>
                      <span>·</span>
                      <span>{waitReason}</span>
                      <span>·</span>
                      <span className="capitalize">{ops.risk} risk</span>
                      <span>·</span>
                      <span>{sla}</span>
                    </div>
                  </Link>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" nativeButton={false} render={<Link href={paths.queueRun(run.id)} />}>
                      Open run
                    </Button>
                    {canOperate && !ended ? (
                      <>
                        {run.status === "paused" ? (
                          <Button size="sm" variant="outline" onClick={() => onResume(run.id)}>
                            <Play className="size-3.5" /> Resume
                          </Button>
                        ) : RUNNING.includes(run.status) ? (
                          <Button size="sm" variant="outline" onClick={() => onPause(run.id)}>
                            <Pause className="size-3.5" /> Pause
                          </Button>
                        ) : null}
                        {run.status !== "merged" ? (
                          <Button size="sm" variant="outline" onClick={() => onCancel(run.id)}>
                            <X className="size-3.5" /> Cancel
                          </Button>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <IconTile>
          <ListOrdered className="size-4" aria-hidden="true" />
        </IconTile>
        <span className="text-2xl font-semibold">{value}</span>
      </div>
      <p className="mt-3 text-sm font-medium">{label}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
