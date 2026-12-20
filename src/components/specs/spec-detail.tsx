import { useMemo, useState } from "react";
import { Link } from "@/components/link";
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Factory,
  FileCode2,
  FlaskConical,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { MonacoEditor } from "@/components/monaco-editor";
import { StatusBadge } from "@/components/status-badge";
import { PageBody } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { EmptyMissingArt } from "@/components/illustrations";
import { SpecAcceptanceCriteriaEditor } from "@/components/specs/criterion-editor";
import {
  SpecQuietTextarea,
  SpecSectionLabel,
} from "@/components/specs/spec-fields";
import { SpecTestCasesEditor } from "@/components/specs/test-case-editor";
import { SegmentPanel, SegmentTabs } from "@/components/segment-tabs";
import { useRuns } from "@/components/runs/runs-provider";
import {
  addTestCase,
  coverageSummary,
  generateTestsFromScope,
  getBlockingFindings,
  isSpecReady,
  lintSpec,
  resolveQuestion,
  specToYaml,
} from "@/lib/spec";
import type { Spec } from "@/lib/types";
import { cn } from "@/lib/utils";

export function SpecDetail({
  id,
  embedded = false,
  runId,
}: {
  id: string;
  embedded?: boolean;
  runId?: string;
}) {
  const { getSpecById, getRunForSpec, getKnowledgeForRequest, updateSpec, sendToFactory } = useRuns();
  const spec = getSpecById(id);
  const linkedRun = getRunForSpec(id);
  const knowledgeSpec = linkedRun
    ? getKnowledgeForRequest(linkedRun.requestId ?? linkedRun.id)
    : undefined;
  const activeRunId = runId ?? linkedRun?.id;
  const canSend =
    Boolean(activeRunId) &&
    (linkedRun?.status === "draft" || linkedRun?.status === "ready");
  const [tab, setTab] = useState("overview");

  const findings = useMemo(() => (spec ? lintSpec(spec) : []), [spec]);
  const blockers = useMemo(() => getBlockingFindings(findings), [findings]);
  const ready = isSpecReady(findings);
  const coverage = spec ? coverageSummary(spec) : { covered: 0, total: 0 };

  if (!spec) {
    const missing = (
      <EmptyState
        illustration={<EmptyMissingArt />}
        title="Requirements not found"
        description="These requirements are not in the current session. Go back to requests and open one from there."
        action={
          <Button variant="outline" nativeButton={false} render={<Link href="/runs" />}>
            Back to requests
          </Button>
        }
      />
    );
    return embedded ? missing : <PageBody>{missing}</PageBody>;
  }

  const currentSpec = spec;

  function patchSpec(patch: Partial<Spec>) {
    updateSpec({ ...currentSpec, ...patch });
  }

  function markReady() {
    if (!ready) return;
    patchSpec({ status: "ready" });
    toast.success("Marked ready", {
      description: "This request can be sent to the factory.",
    });
  }

  function handleSend() {
    if (!ready || !activeRunId) return;
    sendToFactory(activeRunId);
    toast.success("Sent to factory", {
      description: "The factory is asking a few follow-up questions.",
    });
  }

  function replaceSpec(next: Spec) {
    updateSpec(next);
  }

  function addTestForCriterion(acId: string) {
    const ac = currentSpec.acceptanceCriteria.find((c) => c.id === acId);
    updateSpec(
      addTestCase(currentSpec, {
        title: ac ? `Test: ${ac.then.slice(0, 72)}` : "New test",
        level: ac?.category === "security" ? "security" : "unit",
        expectedResult: ac?.then ?? "",
        criterionIds: [acId],
      })
    );
    setTab("tests");
  }

  function generateFromScope() {
    updateSpec(generateTestsFromScope(currentSpec));
    toast.success("Generated tests from scope", {
      description: "Review and edit them, or add more by hand.",
    });
  }

  const markReadyButton = (
    <Button variant="outline" disabled={!ready} onClick={markReady}>
      Mark as ready
    </Button>
  );

  const body = (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          {embedded ? null : (
            <>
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
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-pretty-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                  {spec.title}
                </h1>
                <StatusBadge status={linkedRun?.status ?? spec.status} />
              </div>
            </>
          )}
          {!embedded && (spec.basedOnArticleId || knowledgeSpec) ? (
            <p className="text-sm text-muted-foreground">
              Living spec:{" "}
              <Link
                href={`/knowledge/${spec.basedOnArticleId ?? knowledgeSpec?.articleId}${
                  knowledgeSpec ? `?from=${knowledgeSpec.requestId}` : ""
                }`}
                className="font-medium text-primary hover:underline"
              >
                Open in Knowledge
              </Link>
            </p>
          ) : null}
          {canSend ? (
            <div
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium",
                ready
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
              )}
            >
              {ready ? (
                <>
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Ready to send to the factory
                </>
              ) : (
                <>
                  <AlertTriangle className="size-3.5" aria-hidden="true" />
                  {blockers.length} thing{blockers.length === 1 ? "" : "s"} still need attention
                </>
              )}
            </div>
          ) : null}
        </div>
        {canSend ? (
          <div className="flex flex-wrap items-center gap-2">
            {ready ? (
              markReadyButton
            ) : (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span className="inline-flex">
                      {markReadyButton}
                    </span>
                  }
                />
                <TooltipContent className="max-w-xs">
                  <ul className="list-disc space-y-0.5 pl-3 text-left">
                    {blockers.map((b) => (
                      <li key={b.id}>{b.message}</li>
                    ))}
                  </ul>
                </TooltipContent>
              </Tooltip>
            )}
            <Button disabled={!ready} onClick={handleSend}>
              <Factory className="size-3.5" aria-hidden="true" />
              Send to factory
            </Button>
          </div>
        ) : null}
      </div>

      {canSend && !ready ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <AlertTriangle className="size-4" aria-hidden="true" />
            Finish these before sending
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {blockers.map((b) => (
              <li key={b.id}>
                {b.message} {b.suggestion}
              </li>
            ))}
          </ul>
        </div>
      ) : canSend && ready ? (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>These requirements are complete enough to send. Review the criteria and tests, then send this request to the factory when you are ready.</p>
        </div>
      ) : null}

      <div className="min-w-0 space-y-4">
          <SegmentTabs
            value={tab}
            onValueChange={setTab}
            items={[
              { value: "overview", label: "Goal", count: spec.acceptanceCriteria.length, icon: <ClipboardList className="size-3.5" aria-hidden="true" /> },
              { value: "tests", label: "Tests", count: spec.testCases.length, icon: <FlaskConical className="size-3.5" aria-hidden="true" /> },
              { value: "readiness", label: "Readiness", icon: <CheckCircle2 className="size-3.5" aria-hidden="true" /> },
              { value: "yaml", label: "Machine-readable copy", icon: <FileCode2 className="size-3.5" aria-hidden="true" /> },
            ]}
          >
            <SegmentPanel value="overview" className="space-y-8">
              <section className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
                <div className="space-y-2 px-4 py-4 sm:px-5">
                  <SpecSectionLabel>Goal</SpecSectionLabel>
                  <SpecQuietTextarea
                    value={spec.intent}
                    rows={2}
                    aria-label="Goal"
                    className="text-base leading-relaxed text-foreground md:text-[15px]"
                    onChange={(e) => patchSpec({ intent: e.target.value })}
                  />
                </div>
                <div className="grid border-t border-border/70 sm:grid-cols-2">
                  <div className="space-y-2 px-4 py-4 sm:px-5">
                    <SpecSectionLabel>In scope</SpecSectionLabel>
                    <ul className="space-y-0.5">
                      {spec.scope.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground/35" aria-hidden="true" />
                          <SpecQuietTextarea
                            value={item}
                            rows={1}
                            aria-label={`In scope item ${i + 1}`}
                            onChange={(e) => {
                              const scope = [...spec.scope];
                              scope[i] = e.target.value;
                              patchSpec({ scope });
                            }}
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-2 border-t border-border/70 px-4 py-4 sm:border-t-0 sm:border-l sm:px-5">
                    <SpecSectionLabel>Out of scope</SpecSectionLabel>
                    {spec.nonGoals.length === 0 ? (
                      <p className="text-sm text-amber-700 dark:text-amber-400">
                        Add at least one thing this change will not do.
                      </p>
                    ) : null}
                    <ul className="space-y-0.5">
                      {spec.nonGoals.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground/35" aria-hidden="true" />
                          <SpecQuietTextarea
                            value={item}
                            rows={1}
                            aria-label={`Out of scope item ${i + 1}`}
                            onChange={(e) => {
                              const nonGoals = [...spec.nonGoals];
                              nonGoals[i] = e.target.value;
                              patchSpec({ nonGoals });
                            }}
                          />
                        </li>
                      ))}
                    </ul>
                    <Button
                      size="xs"
                      variant="ghost"
                      type="button"
                      className="text-muted-foreground"
                      onClick={() =>
                        patchSpec({
                          nonGoals: [...spec.nonGoals, "This change will not…"],
                        })
                      }
                    >
                      Add out-of-scope item
                    </Button>
                  </div>
                </div>
              </section>

              <div className="space-y-3">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold">What “done” looks like</h2>
                  <p className="text-sm text-muted-foreground">
                    Each item is a starting situation, an action, and the expected result. Open a row to edit it.
                  </p>
                </div>
                <SpecAcceptanceCriteriaEditor
                  spec={spec}
                  findings={findings}
                  onChange={replaceSpec}
                  onAddTest={addTestForCriterion}
                />
              </div>
            </SegmentPanel>

            <SegmentPanel value="tests">
              <SpecTestCasesEditor
                spec={spec}
                onChange={replaceSpec}
                onGenerateFromScope={generateFromScope}
              />
            </SegmentPanel>

            <SegmentPanel value="readiness">
              <section className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
                <div className="space-y-3 px-4 py-4 sm:px-5">
                  <SpecSectionLabel>Test coverage</SpecSectionLabel>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-muted-foreground">Criteria with tests</span>
                    <span className="font-medium tabular-nums">
                      {coverage.covered} of {coverage.total}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{
                        width: `${
                          coverage.total === 0
                            ? 0
                            : Math.round((coverage.covered / coverage.total) * 100)
                        }%`,
                      }}
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {blockers.length === 0
                      ? "Nothing is blocking this request."
                      : blockers.length === 1
                        ? "1 blocking item still needs attention."
                        : `${blockers.length} blocking items still need attention.`}
                  </p>
                </div>

                <div className="space-y-3 border-t border-border/70 px-4 py-4 sm:px-5">
                  <SpecSectionLabel>Open questions</SpecSectionLabel>
                  {spec.openQuestions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">None.</p>
                  ) : (
                    <ul className="divide-y divide-border/70">
                      {spec.openQuestions.map((q) => (
                        <li key={q.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                          <p className="text-sm font-medium">{q.question}</p>
                          <p className="text-sm text-muted-foreground">
                            Assumption: {q.assumption}
                          </p>
                          <label className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={q.resolved}
                              onChange={(e) =>
                                patchSpec({
                                  openQuestions: resolveQuestion(
                                    spec.openQuestions,
                                    q.id,
                                    e.target.checked
                                  ),
                                })
                              }
                            />
                            <span>Resolved</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="space-y-2 border-t border-border/70 px-4 py-4 sm:px-5">
                  <SpecSectionLabel>Context files</SpecSectionLabel>
                  <ul className="space-y-1.5">
                    {spec.contextFiles.map((file) => (
                      <li
                        key={file}
                        className="flex items-start gap-1.5 font-mono text-xs text-muted-foreground"
                      >
                        <FileCode2 className="mt-0.5 size-3 shrink-0" />
                        <span className="break-all">{file}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {!embedded && spec.runIds.length > 0 ? (
                  <div className="space-y-2 border-t border-border/70 px-4 py-4 sm:px-5">
                    <SpecSectionLabel>Factory runs</SpecSectionLabel>
                    <div className="flex flex-wrap gap-1.5">
                      {spec.runIds.map((linkedId, index) => (
                        <Link
                          key={linkedId}
                          href={`/runs/${linkedId}`}
                          className="rounded-md border border-border bg-muted/40 px-2 py-1 text-xs hover:bg-muted"
                        >
                          Run {index + 1}
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>
            </SegmentPanel>

            <SegmentPanel value="yaml">
              <div className="h-[480px] overflow-hidden rounded-lg border border-border">
                <MonacoEditor
                  value={specToYaml(spec)}
                  language="yaml"
                  readOnly
                  height="480px"
                />
              </div>
            </SegmentPanel>
          </SegmentTabs>
      </div>
    </>
  );

  return embedded ? body : <PageBody>{body}</PageBody>;
}
