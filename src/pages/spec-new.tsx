import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Link } from "@/components/atoms/link";
import { ArrowLeft, ClipboardPen, Send, SkipForward } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { Badge } from "@/components/atoms/ui/badge";
import { Button } from "@/components/atoms/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/ui/card";
import { Input } from "@/components/atoms/ui/input";
import { Textarea } from "@/components/atoms/ui/textarea";
import { SpecAcceptanceCriteriaEditor } from "@/components/organisms/criterion-editor";
import { SpecTestCasesEditor } from "@/components/organisms/test-case-editor";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { getPlugin } from "@/lib/data";
import { applyArticleContext } from "@/lib/knowledge";
import { KnowledgeArticlePicker, KnowledgeSourceBanner } from "@/components/molecules/knowledge-source";
import { useRuns } from "@/providers/runs-provider";
import { useFactory } from "@/providers/factory-provider";
import { paths } from "@/lib/paths";
import {
  coverageSummary,
  addTestCase,
  generateTestsFromScope,
  getBlockingFindings,
  isSpecReady,
  lintSpec,
} from "@/lib/spec";
import type { KnowledgeArticle, Spec, SpecOpenQuestion } from "@/lib/types";
import { cn } from "@/lib/utils";

type ChatRole = "interviewer" | "user";

interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
}

interface InterviewStep {
  id: string;
  question: string;
  chips: string[];
  apply: (spec: Spec, answer: string) => Spec;
}

const emptyDraft = (pluginName: string): Spec => ({
  id: "spec-draft",
  title: "Untitled draft",
  plugin: pluginName,
  status: "draft",
  intent: "",
  scope: [],
  nonGoals: [],
  contextFiles: [],
  acceptanceCriteria: [],
  testCases: [],
  openQuestions: [],
  runIds: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

function interviewSteps(article?: KnowledgeArticle): InterviewStep[] {
  const screen = article?.snapshot.scope[0] ?? "the named FormFlow screen";
  const file = article?.snapshot.contextFiles[0] ?? "includes/Forms.php";
  return [
    {
      id: "intent",
      question: article
        ? `On “${article.title}”, what should a WordPress admin or form visitor notice after this ships?`
        : "In one sentence, what should a WordPress admin or form visitor notice after this ships?",
      chips: article
        ? [
            `Show the new result on ${screen}`,
            article.snapshot.acceptanceCriteria[0]?.then ?? "Keep current behavior and add the new result",
          ]
        : [
            "Show site time zone under form confirmation times",
            "Stop blank License settings when key is empty",
            "Rate-limit public form submission REST calls",
          ],
      apply: (spec, answer) => ({
        ...spec,
        title: answer,
        intent: answer,
        resultingSummary: answer,
        resultingHowItWorks: article
          ? `${article.snapshot.howItWorks} After this change: ${answer}`
          : answer,
        scope: spec.scope.length > 0 ? spec.scope : [screen],
      }),
    },
    {
      id: "negative",
      question:
        "What exact message, status, or stored result should FormFlow produce on a negative path?",
      chips: [
        "Show an inline admin notice and keep the form usable",
        "Return HTTP 429 with Retry-After",
        "Fall back to Time zone: UTC and do not fatally error",
      ],
      apply: (spec, answer) => {
        const acId = "ac-draft-neg";
        const tcId = "tc-draft-neg";
        return {
          ...spec,
          acceptanceCriteria: [
            ...spec.acceptanceCriteria.filter((a) => a.id !== acId),
            {
              id: acId,
              given: `A negative or invalid condition on ${screen}`,
              when: "The affected FormFlow screen or endpoint runs",
              then: answer,
              category: "negative",
              priority: "must",
              testCaseIds: [tcId],
            },
          ],
          testCases: [
            ...spec.testCases.filter((t) => t.id !== tcId),
            {
              id: tcId,
              title: `Negative path on ${screen}`,
              level: "integration",
              expectedResult: answer,
              lastResult: "not_run",
              source: "generated",
              file: "tests/phpunit/Forms/BuilderTest.php",
            },
          ],
        };
      },
    },
    {
      id: "security",
      question:
        "Which FormFlow security boundary must hold: capability, nonce, or escaping? Name the observable rejection.",
      chips: [
        "WordPress returns a 403 without manage_options",
        "Reject requests without a valid nonce",
        "Escape all echoed labels with esc_html",
      ],
      apply: (spec, answer) => {
        const acId = "ac-draft-sec";
        const tcId = "tc-draft-sec";
        return {
          ...spec,
          acceptanceCriteria: [
            ...spec.acceptanceCriteria.filter((a) => a.id !== acId),
            {
              id: acId,
              given: "A request lacks the required privilege or nonce",
              when: `The ${screen} handler runs`,
              then: answer,
              category: "security",
              priority: "must",
              testCaseIds: [tcId],
            },
          ],
          testCases: [
            ...spec.testCases.filter((t) => t.id !== tcId),
            {
              id: tcId,
              title: "Security boundary enforced",
              level: "security",
              expectedResult: answer,
              lastResult: "not_run",
              source: "generated",
              file: "tests/phpunit/Entries/LookupTest.php",
            },
          ],
        };
      },
    },
    {
      id: "edge",
      question: article
        ? `Name one FormFlow edge case on “${article.title}” and the exact result people should see.`
        : "Name one FormFlow edge case (empty option, long form title, missing time zone) and the exact result.",
      chips: [
        "Empty or whitespace-only option values show the empty-state notice",
        "Form titles longer than 48 characters truncate with an ellipsis",
        "A missing site time zone prints Time zone: UTC",
      ],
      apply: (spec, answer) => {
        const acId = "ac-draft-edge";
        const tcId = "tc-draft-edge";
        const happyId = "ac-draft-happy";
        const happyTc = "tc-draft-happy";
        const without = spec.acceptanceCriteria.filter(
          (a) => a.id !== acId && a.id !== happyId
        );
        const withoutTests = spec.testCases.filter(
          (t) => t.id !== tcId && t.id !== happyTc
        );
        return {
          ...spec,
          nonGoals:
            spec.nonGoals.length > 0
              ? spec.nonGoals
              : [
                  "Do not redesign unrelated FormFlow screens",
                  "Do not change public APIs beyond this fix",
                ],
          acceptanceCriteria: [
            ...without,
            {
              id: happyId,
              given: `A person uses ${screen} on the happy path`,
              when: "They complete the primary action",
              then: spec.intent || `The ${screen} shows the requested result`,
              category: "happy_path",
              priority: "must",
              testCaseIds: [happyTc],
            },
            {
              id: acId,
              given: `Edge case: ${answer}`,
              when: `${screen} runs in that state`,
              then: answer,
              category: "boundary",
              priority: "should",
              testCaseIds: [tcId],
            },
          ],
          testCases: [
            ...withoutTests,
            {
              id: happyTc,
              title: `Happy path on ${screen}`,
              level: "acceptance",
              expectedResult: spec.intent || `${screen} shows the requested result`,
              lastResult: "not_run",
              source: "generated",
              file: "tests/phpunit/Forms/BuilderTest.php",
            },
            {
              id: tcId,
              title: `Edge: ${answer}`,
              level: "unit",
              expectedResult: answer,
              lastResult: "not_run",
              source: "generated",
              file: "tests/phpunit/Forms/BuilderTest.php",
            },
          ],
          openQuestions: [
            {
              id: "oq-draft-1",
              question: "Any follow-up product decision still open?",
              assumption: "Ship with the answers chosen in this interview.",
              resolved: true,
            } satisfies SpecOpenQuestion,
          ],
          contextFiles: spec.contextFiles.length > 0 ? spec.contextFiles : [file],
          design: {
            files: (spec.contextFiles.length > 0 ? spec.contextFiles : [file]).map((path) => ({
              path,
              action: "modify" as const,
              criterionIds: [happyId, acId],
            })),
            interfaces: spec.scope.length > 0 ? spec.scope : [screen],
            data: ["Keep stored FormFlow data inside this capability."],
            risks: [
              {
                description: "The change could affect a neighboring FormFlow screen.",
                mitigation: "Keep the diff inside the named files.",
              },
            ],
          },
          livingMatchConfirmed: Boolean(article) || spec.livingMatchConfirmed,
          newCapability: !article,
          status: "draft",
        };
      },
    },
  ];
}

function applyAllSteps(base: Spec, answers: Record<string, string>, article?: KnowledgeArticle): Spec {
  let next = base;
  for (const step of interviewSteps(article)) {
    const answer = answers[step.id];
    if (answer) next = step.apply(next, answer);
  }
  return next;
}

function buildInterviewDraft(
  pluginName: string,
  request: string,
  answers: Record<string, string>,
  article?: KnowledgeArticle
): Spec {
  const base = emptyDraft(pluginName);
  const next = {
    ...base,
    intent: request.trim() || base.intent,
    title: request.trim() ? request.trim().slice(0, 80) : base.title,
  };
  if (request.trim() && !answers.intent) {
    next.scope = ["Derived from the plain-language request"];
  }
  const drafted = applyAllSteps(next, answers, article);
  return article ? applyArticleContext(drafted, article) : { ...drafted, newCapability: true, livingMatchConfirmed: true };
}

export function SpecNewPage() {
  const plugin = getPlugin();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const from = searchParams.get("from") ?? "";
  const intentParam = searchParams.get("intent") ?? "";
  const { addRequirement, getKnowledgeArticle } = useRuns();
  const { currentUser } = useFactory();
  const [articleId, setArticleId] = useState(from);
  const article = articleId ? getKnowledgeArticle(articleId) : undefined;
  const steps = interviewSteps(article);
  const [request, setRequest] = useState(intentParam);
  const [started, setStarted] = useState(false);
  const [draftAnswer, setDraftAnswer] = useState("");
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [done, setDone] = useState(false);
  const [authored, setAuthored] = useState<Spec | null>(null);
  const [wizardStep, setWizardStep] = useState<"describe" | "questions" | "review">(
    "describe"
  );
  const [reviewTab, setReviewTab] = useState("draft");

  const interviewDraft = buildInterviewDraft(plugin.name, request, answers, article);

  function applyArticle(nextId: string) {
    setArticleId(nextId);
    const nextArticle = nextId ? getKnowledgeArticle(nextId) : undefined;
    if (nextArticle) {
      setAuthored((prev) => (prev ? applyArticleContext(prev, nextArticle) : prev));
    }
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        if (nextId) params.set("from", nextId);
        else params.delete("from");
        return params;
      },
      { replace: true }
    );
  }

  const draft = authored ?? interviewDraft;

  const findings = lintSpec(draft, { article, requireMatchConfirm: true });
  const blockers = getBlockingFindings(findings);
  const ready = isSpecReady(findings);
  const coverage = coverageSummary(draft);

  function startInterview() {
    if (!request.trim()) {
      toast.error("Describe the change first", {
        description: "Write what people should notice after this ships.",
      });
      return;
    }
    setStarted(true);
    setWizardStep("questions");
    setMessages([
      {
        id: "m0",
        role: "interviewer",
        text: interviewSteps(article)[0].question,
      },
    ]);
  }

  function pushAnswer(answer: string) {
    const step = steps[stepIndex];
    if (!step || done || !answer.trim()) return;
    setDraftAnswer("");

    const nextAnswers = { ...answers, [step.id]: answer };
    setAnswers(nextAnswers);
    setMessages((prev) => [
      ...prev,
      { id: `u-${step.id}`, role: "user", text: answer },
    ]);

    const nextIndex = stepIndex + 1;
    if (nextIndex >= steps.length) {
      setAuthored(buildInterviewDraft(plugin.name, request, nextAnswers, article));
      setDone(true);
      setWizardStep("review");
      setStepIndex(nextIndex);
      setMessages((prev) => [
        ...prev,
        {
          id: "m-done",
          role: "interviewer",
          text: "The draft is structured enough to review. Check the requirements and tests, then save it.",
        },
      ]);
      return;
    }

    setStepIndex(nextIndex);
    setMessages((prev) => [
      ...prev,
      {
        id: `m-${steps[nextIndex].id}`,
        role: "interviewer",
        text: steps[nextIndex].question,
      },
    ]);
  }

  function skipToEnd() {
    const seeded: Record<string, string> = {
      intent:
        answers.intent ??
        (request.trim() || "Show a clearer empty state on the settings screen"),
      negative:
        answers.negative ??
        "Show an inline admin notice and keep the form usable",
      security: answers.security ?? "Require manage_options",
      edge: answers.edge ?? "Empty or whitespace-only option values",
    };
    setStarted(true);
    setAnswers(seeded);
    setAuthored(buildInterviewDraft(plugin.name, request, seeded, article));
    setDone(true);
    setWizardStep("review");
    setStepIndex(steps.length);
    setMessages([
      {
        id: "m0",
        role: "interviewer",
        text: "Skipped the interview and filled a complete draft from defaults.",
      },
      ...steps.map((s) => ({
        id: `u-${s.id}`,
        role: "user" as const,
        text: seeded[s.id],
      })),
      {
        id: "m-done",
        role: "interviewer",
          text: "You can still edit the requirement text; readiness updates as you review the draft.",
      },
    ]);
  }

  const currentStep = started && !done ? steps[stepIndex] : null;

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Work"
          title="Write a requirement"
          icon={<ClipboardPen className="size-5" aria-hidden="true" />}
          description={
            article
              ? `Write a requirement against “${article.title}”. After it is clarified, submit it for approval.`
              : "Link a FormFlow spec, then answer a few questions. The draft is a requirement you can clarify and submit for approval."
          }
          actions={
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={paths.requirements} />}
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to requirements
            </Button>
          }
        />
      }
    >
        <ol className="grid gap-2 sm:grid-cols-3">
          {(
            [
              ["describe", "1. Describe"],
              ["questions", "2. Questions"],
              ["review", "3. Review draft"],
            ] as const
          ).map(([key, label]) => {
            const reachable =
              key === "describe" ||
              (key === "questions" && started) ||
              (key === "review" && done);
            const active = wizardStep === key;
            return (
              <li key={key}>
                <button
                  type="button"
                  disabled={!reachable}
                  onClick={() => reachable && setWizardStep(key)}
                  className={cn(
                    "flex h-10 w-full items-center rounded-lg border px-3 text-sm",
                    active
                      ? "border-primary bg-primary/5 font-medium"
                      : "border-border bg-card text-muted-foreground",
                    !reachable && "opacity-50"
                  )}
                >
                  {label}
                </button>
              </li>
            );
          })}
        </ol>

        {article ? (
          <KnowledgeSourceBanner articleId={article.id} action="change" />
        ) : (
          <KnowledgeArticlePicker value={articleId} onChange={applyArticle} />
        )}

        {wizardStep === "describe" ? (
          <Card>
            <CardHeader>
              <CardTitle>Describe the change</CardTitle>
              <p className="text-sm text-muted-foreground">
                One or two sentences is enough. You can refine details in the questions that follow.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">What should people notice after this ships?</span>
                <Textarea
                  value={request}
                  onChange={(e) => setRequest(e.target.value)}
                  rows={5}
                  placeholder="Example: When the license key is empty, Settings → License shows a blank screen…"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => {
                    if (done) setWizardStep("review");
                    else if (started) setWizardStep("questions");
                    else startInterview();
                  }}
                >
                  {done ? "Review the draft" : started ? "Continue the questions" : "Start the questions"}
                </Button>
                <Button variant="outline" onClick={skipToEnd}>
                  <SkipForward className="size-3.5" aria-hidden="true" />
                  Demo: fill example answers
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {wizardStep === "questions" ? (
          <Card className="flex min-h-[420px] flex-col">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Answer the questions</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  {started && !done
                    ? `Question ${stepIndex + 1} of ${steps.length}. Pick a suggestion or type your own answer.`
                    : "Pick a suggestion or type your own answer."}
                </p>
              </div>
              {started && !done ? (
                <Button size="sm" variant="outline" onClick={skipToEnd}>
                  Demo: skip remaining
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-3">
              <div className="flex-1 space-y-2 overflow-y-auto rounded-xl border border-border bg-muted/20 p-3">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={cn(
                      "max-w-[90%] rounded-lg px-3 py-2 text-sm",
                      m.role === "interviewer"
                        ? "border border-border bg-background"
                        : "ml-auto bg-primary text-primary-foreground"
                    )}
                  >
                    {m.text}
                  </div>
                ))}
              </div>
              {currentStep ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {currentStep.chips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => pushAnswer(chip)}
                        className="rounded-full border border-border bg-background px-3 py-1.5 text-xs hover:bg-muted"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      pushAnswer(draftAnswer);
                    }}
                  >
                    <Input
                      value={draftAnswer}
                      onChange={(e) => setDraftAnswer(e.target.value)}
                      placeholder="Or type your own answer…"
                      aria-label="Your answer"
                      className="h-10"
                    />
                    <Button type="submit" disabled={!draftAnswer.trim()}>
                      <Send className="size-3.5" aria-hidden="true" />
                      Send
                    </Button>
                  </form>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        {wizardStep === "review" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold">Review the draft</h2>
                <Badge
                  variant="outline"
                  className={cn(
                    ready
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                  )}
                >
                  {ready
                    ? "Ready"
                    : `${blockers.length} item${blockers.length === 1 ? "" : "s"} left`}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={!article}
                  onClick={() => {
                    if (!article) return;
                    const requirement = addRequirement(applyArticleContext(draft, article), {
                      name: currentUser.name,
                      role: currentUser.role,
                    });
                    toast.success("Requirement saved", {
                      description: "Clarify it, then submit it for approval.",
                    });
                    navigate(paths.requirement(requirement.id));
                  }}
                >
                  Save requirement
                </Button>
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={<Link href={paths.requirement("spec-003")} />}
                >
                  Open an example requirement
                </Button>
              </div>
            </div>

            <SegmentTabs
              value={reviewTab}
              onValueChange={setReviewTab}
              items={[
                { value: "draft", label: "Draft" },
                { value: "tests", label: "Tests" },
                { value: "readiness", label: "Readiness" },
              ]}
            >
              <SegmentPanel value="draft" className="space-y-6">
                <section className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
                  <div className="space-y-1 px-4 py-4 sm:px-5">
                    <div className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                      Title
                    </div>
                    <div className="font-medium">{draft.title}</div>
                  </div>
                  <div className="space-y-1 border-t border-border/70 px-4 py-4 sm:px-5">
                    <div className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                      Goal
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {draft.intent || "Waiting for the requirement or interview…"}
                    </p>
                  </div>
                  <div className="grid border-t border-border/70 sm:grid-cols-2">
                    <div className="space-y-2 px-4 py-4 sm:px-5">
                      <div className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                        In scope
                      </div>
                      {draft.scope.length ? (
                        <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                          {draft.scope.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted-foreground">—</p>
                      )}
                    </div>
                    <div className="space-y-2 border-t border-border/70 px-4 py-4 sm:border-t-0 sm:border-l sm:px-5">
                      <div className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                        Out of scope
                      </div>
                      {draft.nonGoals.length ? (
                        <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                          {draft.nonGoals.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          Add at least one out-of-scope item before this can be ready.
                        </p>
                      )}
                    </div>
                  </div>
                </section>
                <SpecAcceptanceCriteriaEditor
                  spec={draft}
                  findings={findings}
                  onChange={setAuthored}
                  onAddTest={(acId) => {
                    setAuthored((prev) => {
                      const current = prev ?? draft;
                      const ac = current.acceptanceCriteria.find(
                        (c) => c.id === acId
                      );
                      return addTestCase(current, {
                        title: ac
                          ? `Test: ${ac.then.slice(0, 72)}`
                          : "New test",
                        level:
                          ac?.category === "security" ? "security" : "unit",
                        expectedResult: ac?.then ?? "",
                        criterionIds: [acId],
                      });
                    });
                    setReviewTab("tests");
                  }}
                />
              </SegmentPanel>
              <SegmentPanel value="tests">
                <SpecTestCasesEditor
                  spec={draft}
                  onChange={setAuthored}
                  onGenerateFromScope={() =>
                    setAuthored((prev) =>
                      generateTestsFromScope(prev ?? draft)
                    )
                  }
                />
              </SegmentPanel>
              <SegmentPanel value="readiness" className="space-y-2 text-sm">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Criteria with tests</span>
                  <span className="tabular-nums">
                    {coverage.covered} of {coverage.total}
                  </span>
                </div>
                {blockers.length === 0 ? (
                  <p className="text-sm text-emerald-700 dark:text-emerald-400">
                    Nothing is blocking this draft. You can mark it ready after saving.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {blockers.map((f) => (
                      <li
                        key={f.id}
                        className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-xs"
                      >
                        <div className="font-medium text-amber-800 dark:text-amber-300">
                          {f.message}
                        </div>
                        <div className="text-muted-foreground">{f.suggestion}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </SegmentPanel>
            </SegmentTabs>
          </div>
        ) : null}
    </PageTemplate>
  );
}
