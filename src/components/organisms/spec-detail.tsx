import { useMemo, useState } from "react";
import { Link } from "@/components/atoms/link";
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FileCode2,
  FlaskConical,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/atoms/ui/button";
import { MonacoEditor } from "@/components/atoms/monaco-editor";
import { StatusBadge } from "@/components/molecules/status-badge";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptyMissingArt } from "@/components/atoms/illustrations";
import { SpecAcceptanceCriteriaEditor } from "@/components/organisms/criterion-editor";
import {
  SpecQuietTextarea,
  SpecSectionLabel,
} from "@/components/molecules/spec-fields";
import { SpecTestCasesEditor } from "@/components/organisms/test-case-editor";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { useRuns } from "@/providers/runs-provider";
import {
  addTestCase,
  coverageSummary,
  criterionDeltasFor,
  criterionRollup,
  generateTestsFromScope,
  getBlockingFindings,
  isSpecReady,
  lintSpec,
  resolveQuestion,
  resultForCriterion,
  specFromYaml,
  specToYaml,
} from "@/lib/spec";
import { previewPublish } from "@/lib/knowledge";
import type { Spec } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useFactory } from "@/providers/factory-provider";
import { canRequestFactoryRun, isUnapprovedStatus, latestFactoryRun } from "@/lib/workflow";
import { paths } from "@/lib/paths";
import { Textarea } from "@/components/atoms/ui/textarea";

export function SpecDetail({
  id,
  embedded = false,
}: {
  id: string;
  embedded?: boolean;
  runId?: string;
}) {
  const {
    runs,
    getSpecById,
    getRunForSpec,
    getKnowledgeForRequest,
    getKnowledgeArticle,
    updateSpec,
    submitRequirement,
    approveRequirement,
    sendRequirementBack,
    closeRequirement,
    reopenRequirement,
    startRevision,
    requestFactoryRun,
    rebaseSpec,
  } = useRuns();
  const { can, recordAudit, currentUser } = useFactory();
  const spec = getSpecById(id);
  const linkedRun = getRunForSpec(id);
  const knowledgeSpec = linkedRun
    ? getKnowledgeForRequest(linkedRun.requestId ?? linkedRun.id)
    : spec
      ? getKnowledgeForRequest(spec.id)
      : undefined;
  const article =
    (spec?.basedOnArticleId ? getKnowledgeArticle(spec.basedOnArticleId) : undefined) ??
    (knowledgeSpec ? getKnowledgeArticle(knowledgeSpec.articleId) : undefined);
  const unapproved = spec ? isUnapprovedStatus(spec.status) : false;
  const canEdit =
    Boolean(spec) &&
    ((spec?.status === "draft" && can("edit_spec")) ||
      (spec?.status === "awaiting_approval" && can("approve_spec")));
  const [tab, setTab] = useState("overview");
  const [note, setNote] = useState("");
  const listHref = paths.requirements;
  const listLabel = "All requirements";

  const findings = useMemo(
    () => (spec ? lintSpec(spec, { article, requireMatchConfirm: true }) : []),
    [article, spec]
  );
  const blockers = useMemo(() => getBlockingFindings(findings), [findings]);
  const ready = isSpecReady(findings);
  const coverage = spec ? coverageSummary(spec) : { covered: 0, total: 0 };
  const latestRun = spec ? latestFactoryRun(spec, runs) : undefined;
  const canRequestRun = spec ? canRequestFactoryRun(spec, runs) : false;
  const deltas = spec ? criterionDeltasFor(spec, article) : [];
  const publishPreview = spec && article ? previewPublish(article, spec) : undefined;
  const rollup = spec ? criterionRollup(spec) : undefined;

  if (!spec) {
    const missing = (
      <EmptyState
        illustration={<EmptyMissingArt />}
        title="Requirement not found"
        description="This requirement is not in the current session. Go back to requirements and open one from there."
        action={
          <Button variant="outline" nativeButton={false} render={<Link href={paths.requirements} />}>
            Back to requirements
          </Button>
        }
      />
    );
    return missing;
  }

  const currentSpec = spec;

  function patchSpec(patch: Partial<Spec>) {
    if (!canEdit) return;
    updateSpec({ ...currentSpec, ...patch });
  }

  function handleSubmit() {
    if (!ready) return;
    submitRequirement(currentSpec.id, currentUser.name);
    recordAudit("Submitted requirement", currentSpec.id, currentSpec.title);
    toast.success("Submitted for approval", {
      description: "The engineering lead can approve, send back, or close this requirement.",
    });
  }

  function handleApprove() {
    approveRequirement(currentSpec.id, currentUser.name);
    recordAudit("Approved requirement", currentSpec.id, currentSpec.title);
    toast.success("Requirement approved", {
      description: "This requirement is approved. Request a factory run when you are ready.",
    });
  }

  function replaceSpec(next: Spec) {
    if (!canEdit) return;
    updateSpec(next);
  }

  function addTestForCriterion(acId: string) {
    if (!canEdit) return;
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
    if (!canEdit) return;
    updateSpec(generateTestsFromScope(currentSpec));
    toast.success("Generated tests from scope", {
      description: "Review and edit them, or add more by hand.",
    });
  }

  const body = (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          {embedded ? null : (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="-ml-2 gap-1.5 text-muted-foreground"
                nativeButton={false}
                render={<Link href={listHref} />}
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                {listLabel}
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-pretty-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                  {spec.title}
                </h1>
                <StatusBadge status={spec.status} />
              </div>
            </>
          )}
          {!embedded && (spec.basedOnArticleId || knowledgeSpec) ? (
            <p className="text-sm text-muted-foreground">
              Changes{" "}
              <Link
                href={`/specs/${spec.basedOnArticleId ?? knowledgeSpec?.articleId}${
                  knowledgeSpec ? `?from=${knowledgeSpec.requestId}` : ""
                }`}
                className="font-medium text-primary hover:underline"
              >
                {article?.title ?? "current spec"}
              </Link>
            </p>
          ) : null}
          {unapproved && spec.status !== "closed" ? (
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
                  Ready to submit for approval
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
        <div className="flex flex-wrap items-center gap-2">
          {spec.status === "draft" ? (
            <Button disabled={!ready || !can("edit_spec")} onClick={handleSubmit}>
              Submit for approval
            </Button>
          ) : null}
          {spec.status === "awaiting_approval" && can("approve_spec") ? (
            <>
              <Button onClick={handleApprove}>Approve requirement</Button>
              <Button
                variant="outline"
                disabled={!note.trim()}
                onClick={() => {
                  sendRequirementBack(spec.id, note);
                  recordAudit("Sent requirement back", spec.id, note);
                  toast.message("Sent back for clarification");
                }}
              >
                Send back
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  closeRequirement(spec.id, currentUser.name, note);
                  recordAudit("Closed requirement", spec.id, note || spec.title);
                  toast.message("Requirement closed");
                }}
              >
                Close
              </Button>
            </>
          ) : null}
          {spec.status === "closed" && can("edit_spec") ? (
            <Button
              onClick={() => {
                reopenRequirement(spec.id);
                recordAudit("Reopened requirement", spec.id, spec.title);
                toast.success("Requirement reopened");
              }}
            >
              Reopen
            </Button>
          ) : null}
          {spec.status === "in_factory" && latestRun ? (
            <Button variant="outline" nativeButton={false} render={<Link href={paths.queueRun(latestRun.id)} />}>
              Open factory run
            </Button>
          ) : null}
          {spec.status === "merged" && latestRun ? (
            <Button variant="outline" nativeButton={false} render={<Link href={paths.queueRun(latestRun.id)} />}>
              Open merged run
            </Button>
          ) : null}
          {canRequestRun && can("request_factory_run") ? (
            <Button
              onClick={() => {
                const run = requestFactoryRun(spec.id);
                if (!run) return;
                recordAudit("Requested factory run", spec.id, run.id);
                toast.success("Factory run requested", {
                  description: "Open the run for the plan, checks, and review.",
                });
              }}
            >
              Request factory run
            </Button>
          ) : null}
          {(spec.status === "approved" || spec.status === "in_factory" || spec.status === "merged") && can("edit_spec") ? (
            <Button
              variant="outline"
              onClick={() => {
                startRevision(spec.id);
                recordAudit("Started requirement revision", spec.id, `Revision ${spec.version ?? "1"}`);
                toast.message("Revision started", {
                  description: "This requirement stays on Requirements until it is approved again.",
                });
              }}
            >
              Start a new revision
            </Button>
          ) : null}
          {article && spec.basedOnArticleVersion && spec.basedOnArticleVersion !== article.currentVersion ? (
            <Button variant="outline" onClick={() => rebaseSpec(spec.id)}>
              Rebase onto {article.currentVersion}
            </Button>
          ) : null}
        </div>
      </div>

      {spec.approvalNote ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
          <p className="font-medium">Sent back for clarification</p>
          <p className="mt-1 text-muted-foreground">{spec.approvalNote}</p>
        </div>
      ) : null}
      {spec.status === "closed" ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm">
          <p className="font-medium">Closed{spec.closedBy ? ` by ${spec.closedBy}` : ""}</p>
          <p className="mt-1 text-muted-foreground">{spec.closedReason}</p>
        </div>
      ) : null}
      {spec.status === "awaiting_approval" && can("approve_spec") ? (
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Approval note</span>
          <Textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Required to send back. Optional when closing."
            rows={2}
          />
        </label>
      ) : null}

      {unapproved && spec.status !== "closed" && !ready ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <AlertTriangle className="size-4" aria-hidden="true" />
            Finish these before submitting
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {blockers.map((b) => (
              <li key={b.id}>
                {b.message} {b.suggestion}
              </li>
            ))}
          </ul>
        </div>
      ) : unapproved && ready && spec.status === "draft" ? (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>This requirement is complete. Submit it for engineering-lead approval.</p>
        </div>
      ) : null}

      <div className="min-w-0 space-y-4">
          <SegmentTabs
            value={tab}
            onValueChange={setTab}
            items={[
              { value: "overview", label: "Goal", count: spec.acceptanceCriteria.length, icon: <ClipboardList className="size-3.5" aria-hidden="true" /> },
              { value: "delta", label: "Spec delta", count: deltas.length },
              { value: "tests", label: "Tests", count: spec.testCases.length, icon: <FlaskConical className="size-3.5" aria-hidden="true" /> },
              { value: "readiness", label: "Readiness", icon: <CheckCircle2 className="size-3.5" aria-hidden="true" /> },
              { value: "chain", label: "Trace" },
              { value: "design", label: "Planning notes" },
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
                    readOnly={!canEdit}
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
                            readOnly={!canEdit}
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
                            readOnly={!canEdit}
                            onChange={(e) => {
                              const nonGoals = [...spec.nonGoals];
                              nonGoals[i] = e.target.value;
                              patchSpec({ nonGoals });
                            }}
                          />
                        </li>
                      ))}
                    </ul>
                    {canEdit ? (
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
                    ) : null}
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
                  readOnly={!canEdit}
                />
              </div>
            </SegmentPanel>

            <SegmentPanel value="delta" className="space-y-4">
              <section className="rounded-xl border border-border bg-card px-4 py-4 text-sm">
                <p className="font-medium">Change against the current spec</p>
                <p className="mt-1 text-muted-foreground">
                  {article
                    ? `This requirement proposes the next version of ${article.title} (${article.currentVersion}).`
                    : "Link a FormFlow spec to compare current behavior with the proposed next version."}
                </p>
              </section>
              {publishPreview ? (
                <div className="grid gap-3 lg:grid-cols-2">
                  <section className="rounded-xl border border-border bg-card px-4 py-4 text-sm">
                    <p className="font-medium">Current spec</p>
                    <p className="mt-2 text-muted-foreground">{publishPreview.current.howItWorks}</p>
                  </section>
                  <section className="rounded-xl border border-border bg-card px-4 py-4 text-sm">
                    <p className="font-medium">Proposed next spec</p>
                    <p className="mt-2 text-muted-foreground">{publishPreview.next.howItWorks}</p>
                  </section>
                </div>
              ) : null}
              <section className="rounded-xl border border-border bg-card px-4 py-4 text-sm">
                <p className="font-medium">Criterion deltas</p>
                {deltas.length === 0 ? (
                  <p className="mt-2 text-muted-foreground">No criterion changes recorded yet.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {deltas.map((delta) => {
                      const criterion =
                        spec.acceptanceCriteria.find((item) => item.id === delta.criterionId) ??
                        article?.snapshot.acceptanceCriteria.find((item) => item.id === delta.criterionId);
                      return (
                        <li key={`${delta.op}-${delta.criterionId}`}>
                          <span className="font-medium">{delta.op}</span>
                          {" · "}
                          {criterion?.then ?? delta.criterionId}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </SegmentPanel>

            <SegmentPanel value="tests" className="space-y-4">
              {rollup ? (
                <p className="text-sm text-muted-foreground">
                  Criterion results: {rollup.passed} passed, {rollup.failed} failed, {rollup.notRun} not run, {rollup.missing} missing
                  {spec.commitSha ? ` · commit ${spec.commitSha}` : ""}.
                </p>
              ) : null}
              <ul className="space-y-2">
                {spec.acceptanceCriteria.map((criterion) => {
                  const result = resultForCriterion(spec, criterion);
                  return (
                    <li key={criterion.id} className="rounded-lg border border-border px-3 py-2 text-sm">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p>{criterion.then}</p>
                        <span className="text-xs capitalize text-muted-foreground">
                          {result === "not_run" ? "Not run" : result === "pass" ? "Passed" : "Failed"}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <SpecTestCasesEditor
                spec={spec}
                onChange={replaceSpec}
                onGenerateFromScope={canEdit ? generateFromScope : undefined}
                readOnly={!canEdit}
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
                      ? "Nothing is blocking this requirement."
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
                              disabled={!canEdit}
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
                          href={paths.queueRun(linkedId)}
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

            <SegmentPanel value="chain" className="space-y-3">
              <section className="rounded-xl border border-border bg-card px-4 py-4 text-sm">
                <p className="font-medium">Trace from spec to published change</p>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted-foreground">
                  <li>
                    Spec {article ? `${article.title} @ ${spec.basedOnArticleVersion ?? article.currentVersion}` : "not linked"}
                  </li>
                  <li>
                    Requirement {spec.id} revision {spec.approvedVersion ?? spec.version ?? "1"} · {spec.status.replace("_", " ")}
                  </li>
                  <li>
                    Factory run{" "}
                    {latestRun ? (
                      <Link href={paths.queueRun(latestRun.id)} className="font-medium text-primary hover:underline">
                        {latestRun.id}
                      </Link>
                    ) : (
                      "not requested"
                    )}
                  </li>
                  <li>Plan files {(spec.design?.files.map((file) => file.path).join(", ") || spec.contextFiles.join(", ")) || "named on the factory run"}</li>
                  <li>Tested commit {latestRun?.commitSha ?? spec.commitSha ?? "not recorded"}</li>
                  <li>
                    Criterion results {rollup ? `${rollup.passed} passed, ${rollup.failed} failed, ${rollup.notRun + rollup.missing} unverified` : "none"}
                  </li>
                  <li>
                    Published spec {spec.status === "merged" && article ? `${article.title} @ ${article.currentVersion}` : "after merge"}
                  </li>
                </ol>
              </section>
            </SegmentPanel>

            <SegmentPanel value="design" className="space-y-3">
              <section className="rounded-xl border border-border bg-card px-4 py-4 text-sm">
                <p className="font-medium">Planning notes</p>
                <p className="mt-1 text-muted-foreground">
                  Product constraints for the factory plan. The run plan names files, tests, and risks before code is written.
                </p>
                {spec.design ? (
                  <div className="mt-2 space-y-2 text-muted-foreground">
                    <p>Files: {spec.design.files.map((file) => file.path).join(", ") || "None"}</p>
                    <p>Interfaces: {spec.design.interfaces.join(", ") || "None"}</p>
                    <p>Data: {spec.design.data.join(" ") || "None"}</p>
                    {spec.design.risks.map((risk) => (
                      <p key={risk.description}>
                        Risk: {risk.description} Mitigation: {risk.mitigation}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-muted-foreground">
                    Add a short design for security or multi-file work: files, interfaces, data, and risks traced to criteria.
                  </p>
                )}
                {canEdit ? (
                  <Button
                    size="sm"
                    className="mt-3"
                    variant="outline"
                    onClick={() =>
                      patchSpec({
                        design: {
                          files: spec.contextFiles.map((path) => ({
                            path,
                            action: "modify",
                            criterionIds: spec.acceptanceCriteria.map((ac) => ac.id),
                          })),
                          interfaces: spec.scope,
                          data: ["Stay inside the named FormFlow capability."],
                          risks: [
                            {
                              description: "The change could affect a neighboring screen.",
                              mitigation: "Keep the diff inside the named files.",
                            },
                          ],
                        },
                      })
                    }
                  >
                    Fill planning notes from scope
                  </Button>
                ) : null}
              </section>
              {!spec.livingMatchConfirmed ? (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
                  <p className="font-medium">Confirm the spec match</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {spec.basedOnArticleId ? (
                      <Button
                        size="sm"
                        disabled={!canEdit}
                        onClick={() => patchSpec({ livingMatchConfirmed: true, frozenAt: undefined })}
                      >
                        Confirm {article?.title ?? spec.basedOnArticleId}
                      </Button>
                    ) : (
                      <p className="text-muted-foreground">Link a FormFlow spec before submitting.</p>
                    )}
                  </div>
                </div>
              ) : null}
            </SegmentPanel>

            <SegmentPanel value="yaml" className="space-y-2">
              <div className="h-[480px] overflow-hidden rounded-lg border border-border">
                <MonacoEditor
                  value={specToYaml(spec)}
                  language="yaml"
                  readOnly={!canEdit}
                  height="480px"
                  onChange={(value) => {
                    if (!canEdit || !value) return;
                    replaceSpec(specFromYaml(value, spec));
                  }}
                />
              </div>
            </SegmentPanel>
          </SegmentTabs>
      </div>
    </div>
  );

  return body;
}
