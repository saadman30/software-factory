import { Link } from "@/components/atoms/link";
import { useNavigate, useParams, useSearchParams } from "react-router";
import {
  ArrowLeft,
  Clock,
  Eye,
  GitMerge,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/atoms/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/atoms/ui/dropdown-menu";
import { PageTemplate } from "@/components/templates/page-layout";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptyMissingArt } from "@/components/atoms/illustrations";
import { StatusBadge } from "@/components/molecules/status-badge";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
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
import { TraceView } from "@/components/organisms/trace-view";
import {
  CostAndSafety,
  ExtraChecksPanel,
  PreviewAndContext,
  ReleaseStrip,
  RunControls,
  RunOpsBanner,
} from "@/components/organisms/run-ops";
import { useFactory } from "@/providers/factory-provider";
import { riskForRun } from "@/lib/ops";
import { LiveRunPanel } from "@/components/organisms/live-run-panel";
import { RequestReview } from "@/components/organisms/request-review";
import { paths, requestHref } from "@/lib/paths";

const runTabs = ["work", "requirements", "trace", "review", "details"] as const;
type RunTab = (typeof runTabs)[number];

function canReview(status: RunStatus) {
  return status === "passed" || status === "needs_human" || status === "failed" || status === "merged";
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
    resumeRun,
  } = useRuns();
  const { can, factoryStopped, decisions, watchedIds, toggleWatch } = useFactory();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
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
  const stageParam = searchParams.get("stage");
  const selectedStage = stageOrder.includes(stageParam as StageKey)
    ? (stageParam as StageKey)
    : null;
  const activeStage = selectedStage ?? run?.currentStage ?? "intake";
  const defaultTab: RunTab =
    run && canReview(run.status)
      ? "review"
      : run?.status === "draft" || run?.status === "ready"
        ? "requirements"
        : "work";
  const [tab, setTab] = useTabParam(runTabs, defaultTab);

  function setStage(next: StageKey) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set("stage", next);
        return params;
      },
      { replace: true }
    );
  }

  if (!run) {
    return (
      <PageTemplate>
        <EmptyState
          illustration={<EmptyMissingArt />}
          title="Request not found"
          description="This request is not in the current session. It may have been created in another browser, or the link is out of date."
          action={
            <Button variant="outline" nativeButton={false} render={<Link href={paths.requests} />}>
              Back to requests
            </Button>
          }
        />
      </PageTemplate>
    );
  }

  const copy = runStatusCopy[run.status];
  const viewingLatest = !latest || run.id === latest.id;
  const generateDone = ["done", "failed"].includes(
    run.stages.find((stage) => stage.key === "generate")?.status ?? "pending"
  );
  const decisionReady = run.status !== "needs_human" || Boolean(decisions[run.id] || run.reviewerFeedback);
  const canMerge =
    can("merge") &&
    !factoryStopped &&
    run.status !== "failed" &&
    decisionReady &&
    (riskForRun(run) !== "high" || can("merge_high_risk"));
  const watching = watchedIds.includes(requestIdFor(run));

  return (
    <PageTemplate bodyClassName="space-y-4">
      <div className="sticky top-14 z-20 -mx-1 space-y-2 bg-background/90 px-1 py-2 backdrop-blur lg:top-0">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 gap-1.5 text-muted-foreground"
          nativeButton={false}
          render={<Link href={paths.requests} />}
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          All requests
        </Button>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-pretty-heading text-2xl font-semibold tracking-tight sm:text-3xl">
                {run.title}
              </h1>
              <StatusBadge status={run.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {viewingLatest ? copy.next : "This is an earlier factory run. Open the latest run to continue."}{" "}
              · Run {currentRunNumber} of {Math.max(requestRuns.length, 1)} ·{" "}
              <RelativeTime iso={run.createdAt} prefix="Started" />
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => toggleWatch(requestIdFor(run))}
            >
              {watching ? "Watching" : "Watch"}
            </Button>
            {!viewingLatest && latest ? (
              <Button nativeButton={false} render={<Link href={requestHref(latest.id)} />}>
                Open latest run
              </Button>
            ) : run.status === "draft" ? (
              <Button onClick={() => setTab("requirements")}>Finish requirements</Button>
            ) : run.status === "ready" ? (
              <Button
                onClick={() => {
                  sendToFactory(run.id);
                  setTab("work");
                  toast.success("Sent to factory");
                }}
              >
                Send to factory
              </Button>
            ) : run.status === "awaiting_plan" ? (
              <Button
                onClick={() => {
                  setTab("work");
                  setStage("plan");
                }}
              >
                Review the plan
              </Button>
            ) : run.status === "paused" ? (
              <Button variant="outline" onClick={() => resumeRun(run.id)}>
                Resume
              </Button>
            ) : run.status === "clarifying" ? (
              <Button
                onClick={() => {
                  setTab("work");
                  setStage("clarify");
                  window.setTimeout(() => {
                    const field = document.getElementById("clarify-answer");
                    field?.scrollIntoView({ behavior: "smooth", block: "center" });
                    field?.focus();
                  }, 0);
                }}
              >
                Answer questions
              </Button>
            ) : canReview(run.status) && run.status !== "merged" ? (
              <Button onClick={() => setTab("review")}>
                <Eye className="size-3.5" />
                Open review
              </Button>
            ) : run.status === "merged" ? (
              <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <GitMerge className="size-4" /> Merged
              </p>
            ) : (
              <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="size-4" /> Factory is working
              </p>
            )}
            {viewingLatest && canReview(run.status) ? (
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="outline" />}>
                  <RefreshCw className="size-3.5" />
                  Re-run
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {stageOrder.map((key) => (
                    <DropdownMenuItem
                      key={key}
                      onClick={() => {
                        const next = rerunRequest(run.id, { fromStage: key });
                        if (!next) return;
                        toast.success(`Started from ${stageCopy[key].short}`);
                        navigate(requestHref(next.id, { tab: "work" }));
                      }}
                    >
                      {stageCopy[key].label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-4">
          <LiveRunPanel run={run} />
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
                    This request still uses the original description.
                  </p>
                  <Button onClick={() => ensureSpecForRun(run.id)}>Write requirements</Button>
                </div>
              )}
            </SegmentPanel>

            <SegmentPanel value="work" className="space-y-4">
              <section aria-labelledby="progress-heading" className="space-y-2">
                <h2 id="progress-heading" className="text-base font-semibold">
                  Progress
                </h2>
                <div className="surface-card">
                  <StageTimeline
                    stages={run.stages}
                    active={activeStage}
                    onSelect={setStage}
                  />
                </div>
              </section>
              <StagePanels
                run={run}
                active={activeStage}
                onStageChange={setStage}
                requestRunCount={requestRuns.length}
                canRerun={viewingLatest}
              />
              {generateDone ? <ExtraChecksPanel run={run} siblings={requestRuns} /> : null}
              {generateDone ? <PreviewAndContext run={run} siblings={requestRuns} /> : null}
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

            <SegmentPanel value="review">
              <RequestReview run={run} siblings={requestRuns} canMerge={canMerge} />
            </SegmentPanel>

            <SegmentPanel value="details">
              <Card>
                <CardHeader>
                  <CardTitle>Technical details</CardTitle>
                </CardHeader>
                <CardContent>
                  <dl className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-muted-foreground">Model</dt>
                      <dd className="font-mono text-sm">{run.model}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Cost</dt>
                      <dd className="font-mono text-sm">{formatUsd(run.costUsd)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Time spent</dt>
                      <dd className="font-mono text-sm">{formatDuration(run.durationSec)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Started</dt>
                      <dd className="font-mono text-sm">{formatDate(run.createdAt)}</dd>
                    </div>
                    {trace ? (
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-muted-foreground">Trace ID</dt>
                        <dd className="font-mono text-sm break-all">
                          <Link href={paths.trace(trace.traceId)} className="text-primary hover:underline">
                            {trace.traceId}
                          </Link>
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </CardContent>
              </Card>
            </SegmentPanel>
          </SegmentTabs>
        </div>

        <aside className="space-y-3 xl:sticky xl:top-4">
          <RunOpsBanner run={run} siblings={requestRuns} />
          <RunControls run={run} />
          {requestRuns.length > 1 ? (
            <RunHistory runs={requestRuns} currentId={run.id} tab={tab} />
          ) : null}
        </aside>
      </div>
    </PageTemplate>
  );
}

export function RunDetailPage() {
  const { id } = useParams();
  if (!id) return null;
  return <RunDetail key={id} id={id} />;
}
