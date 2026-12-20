import { useState } from "react";
import { Link } from "@/components/atoms/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  Check,
  CircleDollarSign,
  Pause,
  Play,
  Shield,
  X,
} from "lucide-react";
import { Button } from "@/components/atoms/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/ui/card";
import { Textarea } from "@/components/atoms/ui/textarea";
import { Badge } from "@/components/atoms/ui/badge";
import { PersonAvatar } from "@/components/atoms/person-avatar";
import { useFactory } from "@/providers/factory-provider";
import { buildRunOps, slaLabel } from "@/lib/ops";
import { formatUsd } from "@/lib/format";
import type { Run } from "@/lib/types";
import { useRuns } from "@/providers/runs-provider";
import { cn } from "@/lib/utils";
import { formatCount } from "@/lib/format";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";

export function RunOpsBanner({ run, siblings }: { run: Run; siblings: Run[] }) {
  const { runs } = useRuns();
  const ops = buildRunOps(run, siblings, runs);
  const { factoryStopped, can } = useFactory();
  const sla = slaLabel(run, ops.slaHours);

  return (
    <div className="grid gap-3">
      <Fact label="Risk" value={ops.risk[0]!.toUpperCase() + ops.risk.slice(1)} hint={`Needs ${ops.requiredReviewer}`} tone={ops.risk === "high" ? "red" : ops.risk === "medium" ? "amber" : "emerald"} />
      <Fact label="Owner" value={ops.owner} hint={ops.watchers.join(", ")} />
      <Fact label="Response window" value={sla} hint={`${ops.slaHours}h from ${ops.source}`} tone={sla.includes("late") ? "red" : sla.startsWith("Due") ? "amber" : "sky"} />
      <Fact
        label="Spend"
        value={formatUsd(run.costUsd)}
        hint={`Cap ${formatUsd(ops.spendCapUsd)} · ${ops.modelRoute}`}
        tone={run.costUsd > ops.spendCapUsd ? "red" : "sky"}
      />
      {ops.duplicateOf ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          <p className="font-medium">Possible duplicate</p>
          <p className="mt-1 text-muted-foreground">{ops.duplicateOf.reason}</p>
          {ops.duplicateOf.runId !== run.id ? (
            <Link href={`/requests/${ops.duplicateOf.runId}`} className="mt-2 inline-block text-primary hover:underline">
              Open existing request
            </Link>
          ) : null}
        </div>
      ) : null}
      {factoryStopped ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm">
          The factory is stopped. Start it again from Governance before approving a plan or merging.
        </div>
      ) : null}
      {!can("approve_plan") && run.status === "awaiting_plan" ? (
        <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          You can read this plan. An engineering lead or developer needs to approve it.
        </div>
      ) : null}
    </div>
  );
}

export function PlanGate({ run, planVisible = true }: { run: Run; planVisible?: boolean }) {
  const { can, factoryStopped, recordAudit } = useFactory();
  const { approvePlan, sendPlanBack } = useRuns();
  const plan = run.stages.find((stage) => stage.key === "plan")?.plan;
  if (run.status !== "awaiting_plan" || !plan) return null;
  const canApprove = can("approve_plan") && !factoryStopped && planVisible;

  return (
    <div className="sticky bottom-3 z-20 rounded-xl border border-amber-500/30 bg-background/95 p-4 shadow-soft backdrop-blur">
      <p className="font-medium">Approve this plan before any code is written</p>
      <p className="mt-1 text-sm text-muted-foreground">
        The factory will change {formatCount(plan.filesToTouch.length, "file")} and add{" "}
        {formatCount(plan.testsToAdd.length, "test")}.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          disabled={!canApprove}
          onClick={() => {
            approvePlan(run.id);
            recordAudit("Approved plan", run.id, plan.summary);
            toast.success("Plan approved", { description: "The factory can write the change." });
          }}
        >
          <Check className="size-3.5" aria-hidden="true" />
          Approve plan
        </Button>
        <Button
          variant="outline"
          disabled={!can("approve_plan")}
          onClick={() => {
            sendPlanBack(run.id);
            recordAudit("Sent plan back", run.id, "Asked the factory to plan again.");
            toast.message("Plan sent back");
          }}
        >
          Ask for a new plan
        </Button>
      </div>
      {!can("approve_plan") ? (
        <p className="mt-2 text-xs text-muted-foreground">
          An engineering lead or developer needs to approve this plan.
        </p>
      ) : !planVisible ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Open the plan before approving.
        </p>
      ) : null}
    </div>
  );
}

export function RunControls({ run }: { run: Run }) {
  const { can, recordAudit } = useFactory();
  const { pauseRun, resumeRun, cancelRun } = useRuns();
  const [confirm, setConfirm] = useState(false);
  const running = ["clarifying", "planning", "generating", "verifying"].includes(run.status);
  if (["merged", "cancelled", "draft", "ready"].includes(run.status)) return null;
  if (!can("operate_queue")) {
    return (
      <p className="text-xs text-muted-foreground">
        Pause and cancel need an engineering role.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {run.status === "paused" ? (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            resumeRun(run.id);
            recordAudit("Resumed request", run.id, "The factory can continue.");
          }}
        >
          <Play className="size-3.5" aria-hidden="true" />
          Resume
        </Button>
      ) : running ? (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            pauseRun(run.id);
            recordAudit("Paused request", run.id, "Work is held.");
          }}
        >
          <Pause className="size-3.5" aria-hidden="true" />
          Pause
        </Button>
      ) : null}
      <Button variant="outline" size="sm" onClick={() => setConfirm(true)}>
        <X className="size-3.5" aria-hidden="true" />
        Cancel
      </Button>
      <ConfirmDialog
        open={confirm}
        title="Cancel this request?"
        description="The factory will stop this request. You can still open it afterward."
        confirmLabel="Cancel request"
        tone="destructive"
        onOpenChange={setConfirm}
        onConfirm={() => {
          cancelRun(run.id);
          recordAudit("Cancelled request", run.id, "The request will not continue.");
          toast.message("Request cancelled");
        }}
      />
    </div>
  );
}

export function ExtraChecksPanel({ run, siblings }: { run: Run; siblings: Run[] }) {
  const ops = buildRunOps(run, siblings);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Checks beyond the required six</CardTitle>
        <p className="text-sm text-muted-foreground">
          Browser, visual, accessibility, compatibility, performance, secrets, and dependency scans.
        </p>
      </CardHeader>
      <CardContent className="grid gap-2 sm:grid-cols-2">
        {ops.extraChecks.map((check) => (
          <div key={check.name} className="rounded-lg border border-border px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{check.name}</span>
              <Badge variant="outline" className="capitalize">
                {check.status}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{check.detail}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function PreviewAndContext({ run, siblings }: { run: Run; siblings: Run[] }) {
  const ops = buildRunOps(run, siblings);
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Preview this change</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-muted-foreground">
            Open a FormFlow preview with this pull request applied, then come back to review.
          </p>
          <div className="rounded-lg border border-dashed border-border bg-muted/40 px-3 py-4">
            <p className="font-medium">{ops.previewLabel}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Preview workspace: {ops.previewUrl.replace("https://", "")}. The live site appears after the backend is connected.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() =>
              toast.message("Preview is a frontend placeholder", {
                description: "A later backend will open a FormFlow site with this change applied.",
              })
            }
          >
            Preview this change
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>What the factory should read</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            Area owner: <span className="font-medium">{ops.areaOwner}</span>
          </p>
          <ul className="space-y-1 font-mono text-xs">
            {ops.contextFiles.map((file) => (
              <li key={file}>{file}</li>
            ))}
          </ul>
          {ops.relatedIncidents.map((incident) => (
            <p key={incident.id} className="text-muted-foreground">
              Related incident: {incident.title}
            </p>
          ))}
          {ops.priorRuns.map((prior) => (
            <Link key={prior.runId} href={`/requests/${prior.runId}`} className="block text-primary hover:underline">
              {prior.title} · {prior.lesson}
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function ReviewBoard({ run, siblings }: { run: Run; siblings: Run[] }) {
  const ops = buildRunOps(run, siblings);
  const { comments, addComment, can, currentUser, decisions, saveDecision, recordAudit } =
    useFactory();
  const { recordDecision } = useRuns();
  const [text, setText] = useState("");
  const [decision, setDecision] = useState(decisions[run.id] ?? "");
  const runComments = comments.filter((comment) => comment.runId === run.id);
  const generate = run.stages.find((stage) => stage.key === "generate");

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Who must review</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-3 text-sm">
          <PersonAvatar name={ops.requiredReviewer} className="size-9 text-xs" />
          <div>
            <p className="font-medium">{ops.requiredReviewer}</p>
            <p className="text-muted-foreground">
              {ops.risk === "high"
                ? "High-risk changes need the engineering lead."
                : "This reviewer owns the merge decision."}
            </p>
          </div>
        </CardContent>
      </Card>

      {run.status === "needs_human" || ops.decisionRequired ? (
        <Card className="border-amber-500/30">
          <CardHeader>
            <CardTitle>Record the open decision</CardTitle>
            <p className="text-sm text-muted-foreground">
              Merge stays closed until a person writes the decision.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              value={decision}
              onChange={(event) => setDecision(event.target.value)}
              rows={3}
              placeholder="Example: Public form lookups stay logged-out, and the query stays prepared."
            />
            <Button
              disabled={!can("review") || !decision.trim()}
              onClick={() => {
                saveDecision(run.id, decision);
                recordDecision(run.id, decision);
                recordAudit("Recorded decision", run.id, decision);
                toast.success("Decision saved");
              }}
            >
              Save decision
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Comments on the change</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Signed in as {currentUser.name}. Comment on a file the reviewer should look at.
          </p>
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={3}
            placeholder="Example: Escape this notice before it is printed."
          />
          <Button
            disabled={!text.trim() || !can("review")}
            onClick={() => {
              addComment({
                runId: run.id,
                text,
                file: generate?.diffs?.[0]?.path,
              });
              setText("");
            }}
          >
            Add comment
          </Button>
          <ul className="space-y-2">
            {runComments.length === 0 ? (
              <li className="text-sm text-muted-foreground">No comments yet.</li>
            ) : (
              runComments.map((comment) => (
                <li key={comment.id} className="rounded-lg border border-border px-3 py-2 text-sm">
                  <p className="font-medium">{comment.author}</p>
                  {comment.file ? (
                    <p className="font-mono text-[11px] text-muted-foreground">{comment.file}</p>
                  ) : null}
                  <p className="mt-1">{comment.text}</p>
                </li>
              ))
            )}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

export function CostAndSafety({ run, siblings }: { run: Run; siblings: Run[] }) {
  const ops = buildRunOps(run, siblings);
  const spend = Math.min(100, Math.round((run.costUsd / ops.spendCapUsd) * 100));
  const tokens = Math.min(100, Math.round((ops.tokensUsed / ops.tokenBudget) * 100));

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CircleDollarSign className="size-4" aria-hidden="true" />
            Cost and model
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <Meter label="Spend against the request cap" value={spend} />
          <Meter label="Tokens against the run budget" value={tokens} />
          <p className="text-muted-foreground">
            Routed to {ops.modelRoute}. Autonomy: {ops.autonomy.replaceAll("_", " ")}.
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="size-4" aria-hidden="true" />
            This run’s factory identity
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p>
            Agent <span className="font-mono">{ops.agentId}</span>
          </p>
          <p className="text-muted-foreground">Sandbox {ops.sandbox}</p>
          <p className="text-muted-foreground">
            The agent can write only this run’s FormFlow workspace.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function ReleaseStrip({ run }: { run: Run }) {
  const { releases } = useFactory();
  if (run.status !== "merged") return null;
  const release = releases.find((item) => item.runId === run.id || item.runId === run.requestId);
  return (
    <Card>
      <CardHeader>
        <CardTitle>After merge</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {release ? (
          <>
            <p>
              Version {release.version} · staging {release.staging} · WordPress.org {release.wpOrg}
            </p>
            <p className="text-muted-foreground">Health: {release.health.replace("_", " ")}</p>
          </>
        ) : (
          <p className="text-muted-foreground">
            This merge is ready for staging. Open Releases to ship or roll back.
          </p>
        )}
        <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/releases" />}>
          Open releases
        </Button>
      </CardContent>
    </Card>
  );
}

function Fact({
  label,
  value,
  hint,
  tone = "sky",
}: {
  label: string;
  value: string;
  hint: string;
  tone?: "sky" | "amber" | "red" | "emerald";
}) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 text-lg font-semibold",
          tone === "red" && "text-red-700 dark:text-red-300",
          tone === "amber" && "text-amber-800 dark:text-amber-300",
          tone === "emerald" && "text-emerald-800 dark:text-emerald-300"
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function PermissionHint({ allowed, children }: { allowed: boolean; children: string }) {
  if (allowed) return null;
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <AlertTriangle className="size-3.5" aria-hidden="true" />
      {children}
    </p>
  );
}
