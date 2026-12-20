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
import { requestHref } from "@/lib/paths";
import type { Run } from "@/lib/types";

const RUNNING = ["planning", "generating", "verifying", "clarifying"];
const WAITING = ["awaiting_plan", "paused", "needs_human", "passed", "failed"];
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
  const latest = groupRequests(runs).map((group) => group.latest);
  const running = latest.filter((run) => RUNNING.includes(run.status) && run.status !== "clarifying");
  const queued = latest.filter((run) => run.status === "clarifying" || run.status === "ready");
  const waiting = latest.filter((run) => WAITING.includes(run.status));

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Work"
          title="Queue"
          description="Running factory jobs, queued work, and items waiting on a person."
          icon={<ListOrdered className="size-5" aria-hidden="true" />}
        />
      }
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Running" value={String(running.length)} hint={`Concurrency ${CONCURRENCY}`} />
        <Stat label="Queued" value={String(queued.length)} hint="Waiting for a factory slot or an answer" />
        <Stat label="Factory" value={factoryStopped ? "Stopped" : "Running"} hint="Kill switch lives in Governance" />
      </div>

      <QueueSection
        title="Running"
        runs={running}
        empty="Nothing is running."
        canOperate={can("operate_queue")}
        onPause={(id) => {
          pauseRun(id);
          recordAudit("Paused request", id, "Queue pause");
        }}
        onResume={(id) => {
          resumeRun(id);
          recordAudit("Resumed request", id, "Queue resume");
        }}
        onCancel={setCancelId}
      />
      <QueueSection
        title="Queued"
        runs={queued}
        empty="The queue is empty."
        canOperate={can("operate_queue")}
        queued
        onPause={() => undefined}
        onResume={() => undefined}
        onCancel={setCancelId}
      />
      <QueueSection
        title="Waiting on a person"
        runs={waiting}
        empty="No request is waiting on a person."
        canOperate={can("operate_queue")}
        waiting
        onPause={() => undefined}
        onResume={(id) => {
          resumeRun(id);
          recordAudit("Resumed request", id, "Queue resume");
        }}
        onCancel={setCancelId}
      />

      <ConfirmDialog
        open={cancelId !== null}
        title="Cancel this request?"
        description="The factory will stop this request. You can still open it afterward."
        confirmLabel="Cancel request"
        tone="destructive"
        onOpenChange={(open) => !open && setCancelId(null)}
        onConfirm={() => {
          if (!cancelId) return;
          cancelRun(cancelId);
          recordAudit("Cancelled request", cancelId, "Queue cancel");
          toast.message("Request cancelled");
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
  queued,
  waiting,
  onPause,
  onResume,
  onCancel,
}: {
  title: string;
  runs: Run[];
  empty: string;
  canOperate: boolean;
  queued?: boolean;
  waiting?: boolean;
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
            const waitReason = queued
              ? run.status === "clarifying"
                ? "Waiting for answers"
                : `Queued · position ${index + 1}`
              : waiting
                ? run.status === "awaiting_plan"
                  ? "Waiting for plan approval"
                  : run.status === "passed"
                    ? "Waiting for review"
                    : run.status === "paused"
                      ? "Paused by a person"
                      : "Waiting on a decision"
                : "Running now";
            return (
              <li key={run.id} className={index > 0 ? "border-t border-border" : ""}>
                <div className="flex flex-col gap-3 px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
                  <Link href={requestHref(run.id)} className="min-w-0 flex-1">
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
                    {run.status === "clarifying" ? (
                      <Button size="sm" nativeButton={false} render={<Link href={requestHref(run.id, { tab: "work", stage: "clarify" })} />}>
                        Answer
                      </Button>
                    ) : waiting ? (
                      <Button size="sm" nativeButton={false} render={<Link href={requestHref(run.id, run.status === "passed" || run.status === "failed" || run.status === "needs_human" ? { tab: "review" } : { tab: "work", stage: run.currentStage })} />}>
                        {run.status === "awaiting_plan"
                          ? "Approve plan"
                          : "Review"}
                      </Button>
                    ) : null}
                    {canOperate ? (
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
                        <Button size="sm" variant="outline" onClick={() => onCancel(run.id)}>
                          <X className="size-3.5" /> Cancel
                        </Button>
                      </>
                    ) : (
                      <p className="text-xs text-muted-foreground">Queue controls need an engineering role.</p>
                    )}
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
