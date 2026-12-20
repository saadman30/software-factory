import { useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { IconTile } from "@/components/atoms/icon-tile";
import { stageIcon } from "@/lib/visuals";
import { Badge } from "@/components/atoms/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/ui/card";
import { Separator } from "@/components/atoms/ui/separator";
import { MonacoDiff } from "@/components/atoms/monaco-diff";
import { Link } from "@/components/atoms/link";
import { testsForCriterion } from "@/lib/spec";
import type { Run, SpecTestResult, Stage, StageKey } from "@/lib/types";
import { cn } from "@/lib/utils";
import { RawIoPanel } from "@/components/molecules/raw-io-panel";
import { RerunStageDialog } from "@/components/organisms/rerun-stage-dialog";
import { VerifyMatrix } from "@/components/organisms/verify-matrix";
import { checkCopy, stageCopy, urgencyLabel } from "@/lib/copy";
import { Button } from "@/components/atoms/ui/button";
import { Textarea } from "@/components/atoms/ui/textarea";
import { toast } from "sonner";
import { useRuns } from "@/providers/runs-provider";
import { PlanGate } from "@/components/organisms/run-ops";
import { Markdown } from "@/components/molecules/markdown";

export function StagePanels({
  run,
  active,
  onStageChange,
  requestRunCount = 1,
  canRerun = true,
}: {
  run: Run;
  active: StageKey;
  onStageChange?: (key: StageKey) => void;
  requestRunCount?: number;
  canRerun?: boolean;
}) {
  const stage = run.stages.find((s) => s.key === active) ?? run.stages[0];
  const copy = stageCopy[stage.key];
  const StageIcon = stageIcon[stage.key];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <IconTile>
            <StageIcon className="size-4" aria-hidden="true" />
          </IconTile>
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{copy.label}</h2>
            <p className="text-sm text-muted-foreground">{copy.description}</p>
          </div>
        </div>
        {!canRerun || run.status === "draft" || run.status === "ready" ? null : (
          <RerunStageDialog
            runId={run.id}
            stageKey={stage.key}
            nextRunNumber={requestRunCount + 1}
          />
        )}
      </div>
      <StageBody run={run} stage={stage} onStageChange={onStageChange} />
      <RawIoPanel stage={stage} />
    </div>
  );
}

const criterionCategoryLabel = {
  happy_path: "Happy path",
  negative: "Negative path",
  security: "Security",
  boundary: "Edge case",
} as const;

function humanVerification(run: Run, fallback: string) {
  const attempts =
    run.stages.find((stage) => stage.key === "verify")?.verifyAttempts ?? [];
  const latest = attempts[attempts.length - 1];
  if (!latest) return fallback;
  return latest.checks
    .map((check) => {
      const result =
        check.status === "pass"
          ? "passed"
          : check.status === "fail"
            ? "failed"
            : "skipped";
      return `${checkCopy[check.name].label} ${result}`;
    })
    .join(" · ");
}

function StageBody({
  run,
  stage,
  onStageChange,
}: {
  run: Run;
  stage: Stage;
  onStageChange?: (key: StageKey) => void;
}) {
  switch (stage.key) {
    case "intake":
      return <IntakePanel run={run} />;
    case "clarify":
      return <ClarifyPanel run={run} stage={stage} onStageChange={onStageChange} />;
    case "plan":
      return <PlanPanel run={run} stage={stage} />;
    case "generate":
      return <GeneratePanel stage={stage} />;
    case "verify":
      return <VerifyPanel run={run} stage={stage} />;
    case "present":
      return <PresentPanel run={run} stage={stage} />;
    default:
      return null;
  }
}

function IntakePanel({ run }: { run: Run }) {
  const fields = [
    ["What people see today", run.specFields.whatUserSees],
    ["What they should see", run.specFields.whatTheyExpect],
    ["Steps to reproduce", run.specFields.scenario],
    ["Where this happens", run.specFields.screenArea],
    ["Urgency", urgencyLabel[run.specFields.urgency]],
  ] as const;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Original request</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="rounded-md bg-muted/50 p-3 text-sm leading-relaxed">
          {run.spec}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map(([label, value]) => (
            <div key={label} className="space-y-1">
              <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {label}
              </div>
              <div className="text-sm">{value || "—"}</div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function ClarifyPanel({
  run,
  stage,
  onStageChange,
}: {
  run: Run;
  stage: Stage;
  onStageChange?: (key: StageKey) => void;
}) {
  const { answerClarify } = useRuns();
  const thread = stage.clarifyThread ?? [];
  const criteria = stage.acceptanceCriteria ?? [];
  const lastMessage = thread[thread.length - 1];
  const waitingForAnswer =
    run.status === "clarifying" && lastMessage?.author === "ai";
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submitAnswer(e: React.FormEvent) {
    e.preventDefault();
    if (!answer.trim()) {
      setError("Write a short answer so the factory can continue.");
      return;
    }
    answerClarify(run.id, answer);
    toast.success("Answer saved", {
      description: "The factory is planning the change. Preview only.",
    });
    onStageChange?.("plan");
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Conversation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {thread.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              The factory has not asked questions yet.
            </p>
          ) : (
            <div className="space-y-3">
              {thread.map((msg, i) => (
                <div
                  key={`${msg.timestamp}-${i}`}
                  className={cn(
                    "max-w-[90%] rounded-lg px-3 py-2 text-sm",
                    msg.author === "ai"
                      ? "bg-muted/70"
                      : "ml-auto bg-primary/10"
                  )}
                >
                  <div className="mb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {msg.author === "ai" ? "Factory" : "You"}
                  </div>
                  {msg.text}
                </div>
              ))}
            </div>
          )}

          {waitingForAnswer ? (
            <form onSubmit={submitAnswer} className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Your answer</span>
                <span className="block text-xs text-muted-foreground">
                  Reply in plain language. The factory uses this to write a clear plan.
                </span>
                <Textarea
                  id="clarify-answer"
                  value={answer}
                  onChange={(e) => {
                    setAnswer(e.target.value);
                    if (error) setError(null);
                  }}
                  rows={3}
                  placeholder="Example: Use “Page 2 of 4”, and keep it the same for every form…"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "clarify-answer-error" : undefined}
                />
              </label>
              {error ? (
                <p id="clarify-answer-error" className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
              <Button type="submit">Send answer</Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>What “done” looks like</CardTitle>
        </CardHeader>
        <CardContent>
          {criteria.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              These appear after you answer the factory’s questions.
            </p>
          ) : (
            <ul className="space-y-2">
              {criteria.map((c) => (
                <li key={c.id} className="flex items-start gap-2 text-sm">
                  {c.confirmed ? (
                    <CheckCircle2 className="mt-0.5 size-4 text-emerald-500" />
                  ) : (
                    <Circle className="mt-0.5 size-4 text-muted-foreground" />
                  )}
                  <span>{c.text}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function PlanPanel({ run, stage }: { run: Run; stage: Stage }) {
  const plan = stage.plan;
  if (!plan) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          {stage.status === "running"
            ? "The factory is writing the plan now. Files, tests, and risks will appear here."
            : "The plan is not ready yet. It appears after clarifying finishes."}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
    <div className="grid gap-3 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Summary</CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed">{plan.summary}</CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Files to touch</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {plan.filesToTouch.length === 0 ? (
            <p className="text-sm text-muted-foreground">None listed.</p>
          ) : (
            plan.filesToTouch.map((f) => (
              <div
                key={f.path}
                className="flex flex-wrap items-baseline gap-2 rounded-md border border-border px-3 py-2"
              >
                <Badge variant="outline" className="capitalize text-[10px]">
                  {f.action}
                </Badge>
                <code className="font-mono text-xs">{f.path}</code>
                <span className="w-full text-xs text-muted-foreground">
                  {f.rationale}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Tests to add</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-inside list-disc space-y-1 text-sm">
            {plan.testsToAdd.length ? (
              plan.testsToAdd.map((t) => <li key={t}>{t}</li>)
            ) : (
              <li className="list-none text-muted-foreground">None</li>
            )}
          </ul>
        </CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Risks</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {plan.risks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No risks called out.</p>
          ) : (
            plan.risks.map((r) => (
              <div key={r.description} className="rounded-md border border-border p-3 text-sm">
                <div className="font-medium">{r.description}</div>
                <div className="mt-1 text-muted-foreground">
                  Mitigation: {r.mitigation}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
    <PlanGate run={run} planVisible />
    </div>
  );
}

function GeneratePanel({ stage }: { stage: Stage }) {
  const diffs = stage.diffs ?? [];
  const [selected, setSelected] = useState(diffs[0]?.path ?? "");
  const file = diffs.find((d) => d.path === selected) ?? diffs[0];

  if (!diffs.length) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          No code change is ready yet. It appears after planning finishes.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-lg border border-border md:h-[min(70vh,640px)] md:flex-row">
      <div className="max-h-40 overflow-auto border-b border-border md:max-h-none md:w-56 md:shrink-0 md:border-r md:border-b-0">
        <div className="p-2">
          <div className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Files
          </div>
          {diffs.map((d) => (
            <button
              key={d.path}
              type="button"
              onClick={() => setSelected(d.path)}
              className={cn(
                "mb-0.5 w-full rounded-md px-2 py-1.5 text-left font-mono text-[11px] leading-snug",
                file?.path === d.path
                  ? "bg-muted font-medium"
                  : "hover:bg-muted/50 text-muted-foreground"
              )}
            >
              {d.path}
            </button>
          ))}
        </div>
      </div>
      <div className="h-[320px] min-w-0 flex-1 md:h-auto">
        {file ? (
          <MonacoDiff
            original={file.original}
            modified={file.modified}
            language={file.language === "plaintext" ? "plaintext" : file.language}
          />
        ) : null}
      </div>
    </div>
  );
}

function VerifyPanel({ run, stage }: { run: Run; stage: Stage }) {
  const attempts = stage.verifyAttempts ?? [];
  const { getSpecForRun } = useRuns();
  const linkedSpec = getSpecForRun(run.id);

  function resultForCriterion(testCaseIds: string[]): SpecTestResult {
    if (!linkedSpec || testCaseIds.length === 0) return "not_run";
    const results = testCaseIds
      .map((id) => linkedSpec.testCases.find((t) => t.id === id)?.lastResult)
      .filter(Boolean) as SpecTestResult[];
    if (results.some((r) => r === "fail")) return "fail";
    if (results.length > 0 && results.every((r) => r === "pass")) return "pass";
    return "not_run";
  }

  return (
    <div className="space-y-3">
      {linkedSpec ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              What “done” looks like{" "}
              <Link
                href={run.specId ? `/requirements/${run.specId}` : "/requirements"}
                className="font-normal text-primary underline-offset-2 hover:underline"
              >
                View requirements
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 p-3">
            {linkedSpec.acceptanceCriteria.map((ac) => {
              const result = resultForCriterion(ac.testCaseIds);
              const tests = testsForCriterion(linkedSpec, ac);
              return (
                <div
                  key={ac.id}
                  className="rounded-lg border border-border px-3 py-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 text-sm leading-relaxed">
                      <span className="font-medium">Then </span>
                      {ac.then}
                    </p>
                    <Badge
                      variant="outline"
                      className={cn(
                        "capitalize",
                        result === "pass" &&
                          "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
                        result === "fail" &&
                          "border-red-500/30 bg-red-500/15 text-red-700 dark:text-red-400",
                        result === "not_run" &&
                          "border-border bg-muted text-muted-foreground"
                      )}
                    >
                      {result === "not_run" ? "Not run" : result === "pass" ? "Passed" : "Failed"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {criterionCategoryLabel[ac.category]} · {tests.length}{" "}
                    {tests.length === 1 ? "test" : "tests"}
                  </p>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}
      {attempts.length ? (
        <VerifyMatrix attempts={attempts} />
      ) : (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Checks have not started yet.
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function PresentPanel({ run, stage }: { run: Run; stage: Stage }) {
  const present = stage.present;
  if (!present) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          The pull request summary is not ready yet.
        </CardContent>
      </Card>
    );
  }

  const bannerClass =
    present.banner === "PASS"
      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
      : present.banner === "FAIL"
        ? "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-400"
        : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-400";

  return (
    <div className="space-y-3">
      <div
        className={cn(
          "rounded-lg border px-4 py-3 text-sm font-semibold tracking-wide",
          bannerClass
        )}
      >
        {present.banner === "PASS"
          ? "Checks passed — ready for your review"
          : present.banner === "FAIL"
            ? "Checks failed — review the findings"
            : "A person needs to decide the next step"}
      </div>
      <Card>
        <CardHeader className="pb-2">
          <div className="text-[11px] text-muted-foreground">Pull request</div>
          <CardTitle className="text-base">{present.prTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Markdown source={present.prDescription} />
          <Separator />
          <div>
            <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Verification report
            </div>
            <p className="text-sm leading-relaxed">
              {humanVerification(run, present.verificationReport)}
            </p>
          </div>
          <div>
            <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Checklist
            </div>
            <ul className="space-y-1.5">
              {present.checklist.map((item) => (
                <li key={item.label} className="flex items-center gap-2 text-sm">
                  {item.checked ? (
                    <CheckCircle2 className="size-4 text-emerald-500" />
                  ) : (
                    <Circle className="size-4 text-muted-foreground" />
                  )}
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
