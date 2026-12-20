import { Link } from "@/components/atoms/link";
import { ListOrdered, Pause, Play, X } from "lucide-react";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { Button } from "@/components/atoms/ui/button";
import { StatusBadge } from "@/components/molecules/status-badge";
import { PersonAvatar } from "@/components/atoms/person-avatar";
import { IconTile } from "@/components/atoms/icon-tile";
import { useRuns } from "@/providers/runs-provider";
import { useFactory } from "@/providers/factory-provider";
import { groupRequests } from "@/lib/requests";
import { buildRunOps, slaLabel } from "@/lib/ops";
import { runStatusCopy } from "@/lib/copy";

const QUEUE_STATUSES = [
  "clarifying",
  "planning",
  "awaiting_plan",
  "generating",
  "verifying",
  "paused",
  "needs_human",
  "passed",
];

const RUNNING_STATUSES = ["clarifying", "planning", "generating", "verifying"];

export function QueuePage() {
  const { runs, pauseRun, resumeRun, cancelRun } = useRuns();
  const { can, recordAudit, factoryStopped } = useFactory();
  const requests = groupRequests(runs)
    .map((group) => group.latest)
    .filter((run) => QUEUE_STATUSES.includes(run.status));
  const running = requests.filter((run) =>
    ["planning", "generating", "verifying"].includes(run.status)
  ).length;

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Work"
          title="Queue"
          description="See what the factory is doing, who owns it, and whether the response window is still open."
          icon={<ListOrdered className="size-5" aria-hidden="true" />}
        />
      }
    >
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="In the factory now" value={String(running)} hint="Concurrency in this preview: 3" />
          <Stat label="Waiting on a person" value={String(requests.filter((run) => runStatusCopy[run.status].tone === "attention").length)} hint="Plan, answers, pause, or a decision" />
          <Stat label="Factory" value={factoryStopped ? "Stopped" : "Running"} hint="Kill switch lives in Governance" />
        </div>
        <ul className="overflow-hidden rounded-xl border border-border bg-card">
          {requests.map((run, index) => {
            const ops = buildRunOps(run, runs, runs);
            const sla = slaLabel(run, ops.slaHours);
            return (
              <li key={run.id} className={index > 0 ? "border-t border-border" : ""}>
                <div className="flex flex-col gap-3 px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
                  <Link href={`/runs/${run.id}`} className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{run.title}</span>
                      <StatusBadge status={run.status} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <PersonAvatar name={ops.owner} />
                      <span>{ops.owner}</span>
                      <span>·</span>
                      <span className="capitalize">{ops.risk} risk</span>
                      <span>·</span>
                      <span>{sla}</span>
                    </div>
                  </Link>
                  {can("operate_queue") ? (
                    <div className="flex gap-2">
                      {run.status === "paused" ? (
                        <Button size="sm" variant="outline" onClick={() => { resumeRun(run.id); recordAudit("Resumed request", run.id, "Queue resume"); }}>
                          <Play className="size-3.5" /> Resume
                        </Button>
                      ) : RUNNING_STATUSES.includes(run.status) ? (
                        <Button size="sm" variant="outline" onClick={() => { pauseRun(run.id); recordAudit("Paused request", run.id, "Queue pause"); }}>
                          <Pause className="size-3.5" /> Pause
                        </Button>
                      ) : null}
                      <Button size="sm" variant="outline" onClick={() => { cancelRun(run.id); recordAudit("Cancelled request", run.id, "Queue cancel"); }}>
                        <X className="size-3.5" /> Cancel
                      </Button>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">Queue controls need an engineering role.</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
    </PageTemplate>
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
