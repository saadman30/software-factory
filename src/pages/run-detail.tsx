import { Link } from "@/components/atoms/link";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  Check,
  CircleAlert,
  CircleDollarSign,
  Clock,
  Cpu,
  Eye,
  GitMerge,
  MessageCircleQuestion,
  MessageSquareWarning,
  NotebookPen,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/atoms/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/ui/card";
import { Textarea } from "@/components/atoms/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/atoms/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/atoms/ui/dialog";
import { PageTemplate } from "@/components/templates/page-layout";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptyMissingArt } from "@/components/atoms/illustrations";
import { StatusBadge } from "@/components/molecules/status-badge";
import { RoleBadge } from "@/components/molecules/role-badge";
import { PersonAvatar } from "@/components/atoms/person-avatar";
import { IconTile } from "@/components/atoms/icon-tile";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { runToneTile } from "@/lib/visuals";
import { formatDuration, formatUsd } from "@/lib/status";
import { RelativeTime } from "@/components/atoms/relative-time";
import { formatDate } from "@/lib/format";
import { runStatusCopy, stageCopy, stageOrder } from "@/lib/copy";
import { SpecDetail } from "@/components/organisms/spec-detail";
import type { RunStatus, StageKey } from "@/lib/types";
import { useTabParam } from "@/hooks/use-tab-param";
import { useRuns } from "@/providers/runs-provider";
import { StageTimeline } from "@/components/organisms/stage-timeline";
import { StagePanels } from "@/components/organisms/stage-panels";
import { RunHistory } from "@/components/organisms/run-history";
import { requestIdFor, runNumber } from "@/lib/requests";
import { cn } from "@/lib/utils";
import { TraceView } from "@/components/organisms/trace-view";
import {
  CostAndSafety,
  ExtraChecksPanel,
  PlanGate,
  PreviewAndContext,
  ReleaseStrip,
  ReviewBoard,
  RunControls,
  RunOpsBanner,
} from "@/components/organisms/run-ops";
import { useFactory } from "@/providers/factory-provider";
import { riskForRun } from "@/lib/ops";

const runTabs = ["work", "requirements", "trace", "review", "details"] as const;
type RunTab = (typeof runTabs)[number];

function canReview(status: RunStatus) {
  return status === "passed" || status === "needs_human" || status === "failed";
}

function RunDetail({ id }: { id: string }) {
  const {
    getRunById,
    getSpecForRun,
    getRunsForRequest,
    getTraceForRun,
    getKnowledgeForRequest,
    getKnowledgeArticle,
    ensureSpecForRun,
    sendToFactory,
    rerunRequest,
    updateRunFeedback,
    markMerged,
    requestChanges,
    resumeRun,
  } = useRuns();
  const { can, factoryStopped, decisions, recordAudit } = useFactory();
  const navigate = useNavigate();
  const run = getRunById(id);
  const requestRuns = getRunsForRequest(id);
  const latest = requestRuns[requestRuns.length - 1];
  const currentRunNumber = run ? runNumber(requestRuns, run.id) : 1;
  const linkedSpec = getSpecForRun(id);
  const knowledgeSpec = run ? getKnowledgeForRequest(requestIdFor(run)) : undefined;
  const livingSpec = knowledgeSpec
    ? getKnowledgeArticle(knowledgeSpec.articleId)
    : undefined;
  const trace = getTraceForRun(id);
  const [feedback, setFeedback] = useState(run?.reviewerFeedback ?? "");
  const [selectedStage, setSelectedStage] = useState<StageKey | null>(null);
  const activeStage = selectedStage ?? run?.currentStage ?? "intake";
  const [confirm, setConfirm] = useState<"merge" | "changes" | null>(null);
  const defaultTab =
    run?.status === "draft" || run?.status === "ready" ? "requirements" : "work";
  const [tab, setTab] = useTabParam(runTabs, defaultTab);

  if (!run) {
    return (
      <PageTemplate>
        <EmptyState
          illustration={<EmptyMissingArt />}
          title="Request not found"
          description="This request is not in the current session. It may have been created in another browser, or the link is out of date."
          action={
            <Button variant="outline" nativeButton={false} render={<Link href="/runs" />}>
              Back to requests
            </Button>
          }
        />
      </PageTemplate>
    );
  }

  const copy = runStatusCopy[run.status];
  const viewingLatest = !latest || run.id === latest.id;
  const meta = [
    ["Model", run.model],
    ["Instructions", `v${run.promptVersion}`],
    ["Safety rules", `v${run.rulesVersion}`],
    ["Cost", formatUsd(run.costUsd)],
    ["Time spent", formatDuration(run.durationSec)],
    ["Started", formatDate(run.createdAt)],
    ["Factory runs", String(Math.max(requestRuns.length, 1))],
  ] as const;
  const reviewable = viewingLatest && canReview(run.status);
  const decisionReady = run.status !== "needs_human" || Boolean(decisions[run.id] || run.reviewerFeedback);
  const canMerge =
    can("merge") &&
    !factoryStopped &&
    run.status !== "failed" &&
    decisionReady &&
    (riskForRun(run) !== "high" || can("merge_high_risk"));
  const showReview = reviewable || (viewingLatest && run.status === "merged");

  return (
    <PageTemplate bodyClassName="space-y-5">
      <div className="space-y-3">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 gap-1.5 text-muted-foreground"
          nativeButton={false}
          render={<Link href="/runs" />}
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          All requests
        </Button>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-pretty-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                {run.title}
              </h1>
              <StatusBadge status={run.status} />
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <PersonAvatar name={run.requester.name} />
              <span>{run.requester.name}</span>
              <RoleBadge role={run.requester.role} />
              <span aria-hidden="true">·</span>
              <span>
                Run {currentRunNumber} of {Math.max(requestRuns.length, 1)}
              </span>
              <RelativeTime iso={run.createdAt} prefix="Started" />
            </div>
          </div>

          {!viewingLatest && latest ? (
            <Button nativeButton={false} render={<Link href={`/runs/${latest.id}`} />}>
              Open latest run
            </Button>
          ) : run.status === "draft" ? (
            <Button
              onClick={() => {
                setTab("requirements");
              }}
            >
              Finish requirements
            </Button>
          ) : run.status === "ready" ? (
            <Button
              onClick={() => {
                sendToFactory(run.id);
                setTab("work");
                toast.success("Sent to factory", {
                  description: "The factory is asking a few follow-up questions.",
                });
              }}
            >
              Send to factory
            </Button>
          ) : run.status === "awaiting_plan" ? (
            <Button
              onClick={() => {
                setTab("work");
                setSelectedStage("plan");
              }}
            >
              Review the plan
            </Button>
          ) : run.status === "paused" ? (
            <Button
              variant="outline"
              onClick={() => {
                resumeRun(run.id);
              }}
            >
              Resume
            </Button>
          ) : run.status === "clarifying" ? (
            <Button
              onClick={() => {
                setTab("work");
                setSelectedStage("clarify");
                window.setTimeout(() => {
                  const field = document.getElementById("clarify-answer");
                  field?.scrollIntoView({ behavior: "smooth", block: "center" });
                  field?.focus();
                }, 0);
              }}
            >
              Answer questions
            </Button>
          ) : reviewable ? (
            <div className="flex flex-col items-end gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => setConfirm("merge")} disabled={!canMerge}>
                  <Check className="size-3.5" aria-hidden="true" />
                  Approve and merge
                </Button>
                <Button variant="outline" disabled={!can("review")} onClick={() => setConfirm("changes")}>
                  <MessageSquareWarning className="size-3.5" aria-hidden="true" />
                  Request changes
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="outline" />}>
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Re-run from a step
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {stageOrder.map((key) => (
                      <DropdownMenuItem
                        key={key}
                        onClick={() => {
                          const next = rerunRequest(run.id, { fromStage: key });
                          if (!next) return;
                          toast.success(
                            next.id === run.id || requestRuns.some((item) => item.id === next.id)
                              ? "A factory run is already in progress"
                              : `Started run ${requestRuns.length + 1}`,
                            {
                              description: `Re-running from ${stageCopy[key].short}. Earlier runs stay on this request.`,
                            }
                          );
                          navigate(`/runs/${next.id}?tab=work`);
                        }}
                      >
                        {stageCopy[key].label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {!can("merge") ? (
                <p className="max-w-xs text-right text-xs text-muted-foreground">
                  Merge needs a developer or engineering lead.
                </p>
              ) : run.status === "needs_human" && !decisionReady ? (
                <p className="max-w-xs text-right text-xs text-muted-foreground">
                  Write the open decision on the Review tab before merging.
                </p>
              ) : null}
            </div>
          ) : run.status === "merged" ? (
            <p className="inline-flex max-w-xs items-center gap-2 text-sm text-muted-foreground">
              <GitMerge className="size-4" aria-hidden="true" />
              This change is already merged.
            </p>
          ) : (
            <p className="inline-flex max-w-xs items-center gap-2 text-sm text-muted-foreground">
              <Clock className="size-4" aria-hidden="true" />
              No action needed right now. The factory is still working.
            </p>
          )}
        </div>
      </div>

      <div
        className={cn(
          "flex gap-3 rounded-xl border px-4 py-3.5 shadow-soft",
          copy.tone === "attention" && "border-amber-500/30 bg-amber-500/10",
          copy.tone === "progress" && "border-sky-500/30 bg-sky-500/10",
          copy.tone === "ready" && "border-emerald-500/30 bg-emerald-500/10",
          copy.tone === "failed" && "border-red-500/30 bg-red-500/10",
          copy.tone === "done" && "border-border bg-muted/40"
        )}
      >
        <IconTile tone={runToneTile(copy.tone)}>
          {copy.tone === "attention" ? (
            <UserRound className="size-4" aria-hidden="true" />
          ) : copy.tone === "progress" ? (
            <RefreshCw className="size-4" aria-hidden="true" />
          ) : copy.tone === "ready" ? (
            <Eye className="size-4" aria-hidden="true" />
          ) : copy.tone === "failed" ? (
            <CircleAlert className="size-4" aria-hidden="true" />
          ) : (
            <GitMerge className="size-4" aria-hidden="true" />
          )}
        </IconTile>
        <div>
          <p className="text-sm font-medium">What to do next</p>
          <p className="mt-0.5 text-sm leading-relaxed">
            {viewingLatest
              ? copy.next
              : "This is an earlier factory run. Open the latest run to review, merge, or re-run."}
          </p>
        </div>
      </div>

      <RunOpsBanner run={run} siblings={requestRuns} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <RunControls run={run} />
      </div>
      <PlanGate run={run} />

      <RunHistory runs={requestRuns} currentId={run.id} tab={tab} />

      <SegmentTabs
        value={tab}
        onValueChange={(next) => setTab(next as RunTab)}
        items={[
          { value: "work", label: "Work" },
          {
            value: "requirements",
            label: "Requirements",
            count: linkedSpec?.acceptanceCriteria.length,
          },
          { value: "trace", label: "Trace" },
          { value: "review", label: "Review" },
          { value: "details", label: "Details" },
        ]}
      >
        <SegmentPanel value="requirements" className="space-y-4">
          {knowledgeSpec ? (
            <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
              <p className="font-medium">
                {knowledgeSpec.phase === "published"
                  ? "Published to Knowledge"
                  : "Based on a living spec"}
              </p>
              <p className="mt-1 text-muted-foreground">
                {knowledgeSpec.phase === "published"
                  ? `Merged as version ${knowledgeSpec.publishedVersion ?? ""} of ${livingSpec?.title ?? "the living product spec"}.`
                  : `This change spec is written against ${livingSpec?.title ?? "the current living spec"}. Merge publishes it as the next version.`}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-2"
                nativeButton={false}
                render={
                  <Link href={`/knowledge/${knowledgeSpec.articleId}?from=${knowledgeSpec.requestId}`} />
                }
              >
                Open {livingSpec?.title ?? "current spec"}
              </Button>
            </div>
          ) : null}
          {linkedSpec ? (
            <SpecDetail id={linkedSpec.id} embedded runId={run.id} />
          ) : (
            <div className="space-y-3 rounded-xl border border-border bg-card px-4 py-6">
              <p className="text-sm text-muted-foreground">
                This request still uses the original description. Add structured requirements when the change needs a written goal, scope, and tests.
              </p>
              <Button
                onClick={() => {
                  ensureSpecForRun(run.id);
                }}
              >
                Write requirements
              </Button>
            </div>
          )}
        </SegmentPanel>

        <SegmentPanel value="work" className="space-y-4">
          <section aria-labelledby="progress-heading" className="space-y-2">
            <div>
              <h2 id="progress-heading" className="text-base font-semibold">
                Progress
              </h2>
              <p className="text-sm text-muted-foreground">
                {stageCopy[activeStage].description} Select a step to inspect it.
              </p>
            </div>
            <div className="surface-card overflow-x-auto px-1">
              <StageTimeline
                stages={run.stages}
                active={activeStage}
                onSelect={setSelectedStage}
              />
            </div>
          </section>

          <StagePanels
            run={run}
            active={activeStage}
            onStageChange={setSelectedStage}
            requestRunCount={requestRuns.length}
            canRerun={viewingLatest}
          />
          <ExtraChecksPanel run={run} siblings={requestRuns} />
          <PreviewAndContext run={run} siblings={requestRuns} />
          <CostAndSafety run={run} siblings={requestRuns} />
          <ReleaseStrip run={run} />
        </SegmentPanel>

        <SegmentPanel value="trace">
          {trace ? (
            <TraceView trace={trace} compact />
          ) : (
            <p className="rounded-xl border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
              A trace appears once this request has a factory run.
            </p>
          )}
        </SegmentPanel>

        <SegmentPanel value="review" className="space-y-4">
          <ReviewBoard run={run} siblings={requestRuns} />
          {showReview ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <NotebookPen className="size-4 text-primary" aria-hidden="true" />
                  Your review notes
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Record what you changed before merging, and why. This helps the factory improve later.
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium">Notes</span>
                  <Textarea
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    rows={5}
                    placeholder="Example: I escaped one extra admin notice the model missed…"
                  />
                </label>
                <Button
                  onClick={() => {
                    updateRunFeedback(run.id, feedback);
                    toast.success("Review notes saved");
                  }}
                >
                  Save notes
                </Button>
              </CardContent>
            </Card>
          ) : (
            <p className="rounded-xl border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
              Review notes become available when this request is ready for a person to look at.
            </p>
          )}
        </SegmentPanel>

        <SegmentPanel value="details">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cpu className="size-4 text-muted-foreground" aria-hidden="true" />
                Technical details
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {trace ? (
                  <div className="flex items-start gap-2 sm:col-span-2 lg:col-span-3">
                    <Cpu className="mt-0.5 size-3.5 text-muted-foreground" aria-hidden="true" />
                    <div>
                      <dt className="text-xs text-muted-foreground">Trace ID</dt>
                      <dd className="font-mono text-sm break-all">
                        <Link href={`/traces/${trace.traceId}`} className="text-primary hover:underline">
                          {trace.traceId}
                        </Link>
                      </dd>
                    </div>
                  </div>
                ) : null}
                {meta.map(([label, value]) => {
                  const MetaIcon =
                    label === "Model"
                      ? Cpu
                      : label === "Instructions"
                        ? MessageCircleQuestion
                        : label === "Safety rules"
                          ? ShieldCheck
                          : label === "Time spent" || label === "Started"
                            ? Clock
                            : label === "Cost"
                              ? CircleDollarSign
                              : NotebookPen;
                  return (
                    <div key={label} className="flex items-start gap-2">
                      <MetaIcon className="mt-0.5 size-3.5 text-muted-foreground" aria-hidden="true" />
                      <div>
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd className="font-mono text-sm">{value}</dd>
                      </div>
                    </div>
                  );
                })}
              </dl>
            </CardContent>
          </Card>
        </SegmentPanel>
      </SegmentTabs>

      <Dialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirm === "merge" ? "Approve and merge this change?" : "Request changes?"}
            </DialogTitle>
            <DialogDescription>
              {confirm === "merge"
                ? "This marks the request as merged in this preview and publishes its spec as a new Knowledge version. Nothing is merged on GitHub."
                : "This tells the factory the change is not ready. In this preview, feedback is not sent to a real system."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (confirm === "merge") {
                  markMerged(run.id);
                  recordAudit("Merged request", run.id, run.title);
                  toast.success("Merged in this preview", {
                    description: "The request spec is now a Knowledge version. Nothing was merged on GitHub.",
                  });
                } else {
                  requestChanges(run.id);
                  recordAudit("Requested changes", run.id, run.title);
                  toast.message("Changes requested", {
                    description: "The request now needs a person to decide the next step.",
                  });
                }
                setConfirm(null);
              }}
            >
              {confirm === "merge" ? "Approve and merge" : "Request changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageTemplate>
  );
}

export function RunDetailPage() {
  const { id } = useParams();
  if (!id) return null;
  return <RunDetail key={id} id={id} />;
}
