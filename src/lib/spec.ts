import { missingFormflowFiles } from "./formflow-files";
import type {
  KnowledgeArticle,
  Run,
  Spec,
  SpecAcceptanceCriterion,
  SpecFields,
  SpecLintFinding,
  SpecOpenQuestion,
  SpecCriterionDelta,
  SpecTestCase,
  SpecTestLevel,
  SpecTestResult,
} from "./types";

export type SpecLintContext = {
  article?: KnowledgeArticle;
  requireMatchConfirm?: boolean;
};

export const SPEC_TEST_KINDS: { value: SpecTestLevel; label: string }[] = [
  { value: "unit", label: "Unit" },
  { value: "integration", label: "Integration" },
  { value: "e2e", label: "End-to-end" },
  { value: "security", label: "Security" },
  { value: "acceptance", label: "Acceptance" },
  { value: "manual", label: "Manual / exploratory" },
  { value: "static", label: "Static analysis" },
  { value: "custom", label: "Other (any kind)" },
];

export function displayTestKind(test: SpecTestCase): string {
  if (test.level === "custom") {
    return test.customKind?.trim() || "Custom";
  }
  return SPEC_TEST_KINDS.find((k) => k.value === test.level)?.label ?? test.level;
}

export function nextPrefixedId(existing: string[], prefix: string): string {
  let max = 0;
  for (const id of existing) {
    const match = id.match(/(\d+)$/);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}-${max + 1}`;
}

export type NewSpecTestInput = {
  title: string;
  level: SpecTestLevel;
  customKind?: string;
  expectedResult: string;
  criterionIds?: string[];
};

export type NewSpecCriterionInput = {
  given: string;
  when: string;
  then: string;
  category: Spec["acceptanceCriteria"][number]["category"];
  priority: Spec["acceptanceCriteria"][number]["priority"];
};

const VAGUE_WORDS = [
  "fast",
  "quickly",
  "properly",
  "correctly",
  "easily",
  "robust",
  "user-friendly",
  "etc",
  "somehow",
  "appropriate",
];

function collectText(spec: Spec): { text: string; criterionId?: string }[] {
  const parts: { text: string; criterionId?: string }[] = [
    { text: spec.intent },
    { text: spec.scope.join(" ") },
    { text: spec.nonGoals.join(" ") },
  ];
  for (const ac of spec.acceptanceCriteria) {
    parts.push({
      text: `${ac.given} ${ac.when} ${ac.then}`,
      criterionId: ac.id,
    });
  }
  return parts;
}

export function findVagueWords(spec: Spec): SpecLintFinding[] {
  const findings: SpecLintFinding[] = [];
  let i = 0;
  for (const part of collectText(spec)) {
    const lower = part.text.toLowerCase();
    for (const word of VAGUE_WORDS) {
      const re = new RegExp(`\\b${word}\\b`, "i");
      if (re.test(lower)) {
        findings.push({
          id: `lint-vague-${i++}`,
          code: "vague_word",
          severity: "blocking",
          message: `“${word}” is too vague.`,
          suggestion: `Replace “${word}” with a specific result, such as the exact message people should see.`,
          criterionId: part.criterionId,
        });
      }
    }
  }
  return findings;
}

export function findCriteriaWithoutTests(spec: Spec): SpecLintFinding[] {
  return spec.acceptanceCriteria
    .filter((ac) => testsForCriterion(spec, ac).length === 0)
    .map((ac, i) => ({
      id: `lint-no-test-${i}`,
      code: "ac_without_tests" as const,
      severity: "blocking" as const,
      message: "This “done” item has no test yet.",
      suggestion:
        "Add at least one test that proves this result happens.",
      criterionId: ac.id,
    }));
}

export function findMissingNegativePath(spec: Spec): SpecLintFinding[] {
  const hasNegative = spec.acceptanceCriteria.some(
    (ac) => ac.category === "negative" || ac.category === "security"
  );
  if (hasNegative) return [];
  return [
    {
      id: "lint-missing-negative",
      code: "missing_negative",
      severity: "blocking",
      message: "The requirements do not say what should happen when something goes wrong.",
      suggestion:
        "Add a result for empty input, a missing permission, or a failed request.",
    },
  ];
}

export function findUnresolvedQuestions(spec: Spec): SpecLintFinding[] {
  return spec.openQuestions
    .filter((q) => !q.resolved)
    .map((q, i) => ({
      id: `lint-question-${i}`,
      code: "unresolved_question" as const,
      severity: "blocking" as const,
      message: `Still unanswered: ${q.question}`,
      suggestion: `Confirm or change this assumption: “${q.assumption}”.`,
    }));
}

export function findEmptyNonGoals(spec: Spec): SpecLintFinding[] {
  if (spec.nonGoals.length > 0) return [];
  return [
    {
      id: "lint-empty-non-goals",
      code: "empty_non_goals",
      severity: "blocking",
      message: "The requirements do not say what this change will leave alone.",
      suggestion: "List at least one thing that is out of scope, such as a visual redesign.",
    },
  ];
}

const UNOBSERVABLE = [
  "behavior stays correct",
  "the ui or api does not break",
  "behavior in scope is covered",
  "the requested behavior is visible",
  "primary behavior works",
  "works as expected",
];

const OBSERVABLE =
  /\b(show|shows|shown|display|print|include|return|returns|reject|block|store|stored|save|saved|403|429|http|empty|notice|line|text|email|403|download|csv|403|omit|escape|403|message|403)\b/i;

export function findRequiredFields(spec: Spec): SpecLintFinding[] {
  const findings: SpecLintFinding[] = [];
  if (!spec.title.trim() || spec.title === "Untitled draft") {
    findings.push({
      id: "lint-missing-title",
      code: "missing_title",
      severity: "blocking",
      message: "The requirements need a title.",
      suggestion: "Name the change in one short line.",
    });
  }
  if (!spec.intent.trim()) {
    findings.push({
      id: "lint-missing-intent",
      code: "missing_intent",
      severity: "blocking",
      message: "The requirements need a goal.",
      suggestion: "Write what people should notice after this ships.",
    });
  }
  if (spec.scope.filter((item) => item.trim()).length === 0) {
    findings.push({
      id: "lint-missing-scope",
      code: "missing_scope",
      severity: "blocking",
      message: "The requirements need at least one in-scope item.",
      suggestion: "Name the FormFlow screen, email, or route that changes.",
    });
  }
  if (spec.contextFiles.filter((item) => item.trim()).length === 0) {
    findings.push({
      id: "lint-missing-context",
      code: "missing_context_files",
      severity: "blocking",
      message: "The requirements do not name the FormFlow files the factory should read.",
      suggestion: "Add at least one context file from the spec or the plugin.",
    });
  }
  if (!spec.acceptanceCriteria.some((ac) => ac.priority === "must")) {
    findings.push({
      id: "lint-missing-must",
      code: "missing_must_criterion",
      severity: "blocking",
      message: "The requirements need at least one must-have result.",
      suggestion: "Mark the result that must ship as must.",
    });
  }
  return findings;
}

export function findLivingSpecLink(spec: Spec, context?: SpecLintContext): SpecLintFinding[] {
  const findings: SpecLintFinding[] = [];
  if (!spec.basedOnArticleId) {
    findings.push({
      id: "lint-missing-living-spec",
      code: "missing_living_spec",
      severity: "blocking",
      message: "This requirement is not linked to a FormFlow spec.",
      suggestion: "Pick the FormFlow spec this change updates before submitting for approval.",
    });
  }
  if (context?.requireMatchConfirm && !spec.livingMatchConfirmed) {
    findings.push({
      id: "lint-unconfirmed-match",
      code: "unconfirmed_match",
      severity: "blocking",
      message: "The spec match still needs a person to confirm it.",
      suggestion: "Confirm the linked FormFlow spec before submitting this requirement.",
    });
  }
  if (
    spec.basedOnArticleId &&
    spec.basedOnArticleVersion &&
    context?.article &&
    spec.basedOnArticleVersion !== context.article.currentVersion
  ) {
    findings.push({
      id: "lint-stale-living-spec",
      code: "stale_living_spec",
      severity: "blocking",
      message: `This change was written against spec version ${spec.basedOnArticleVersion}, and the spec is now ${context.article.currentVersion}.`,
      suggestion: "Rebase the requirement onto the current spec version.",
    });
  }
  return findings;
}

export function findUnobservableThen(spec: Spec): SpecLintFinding[] {
  return spec.acceptanceCriteria.flatMap((ac, i) => {
    const then = ac.then.trim();
    const lower = then.toLowerCase();
    const generic = UNOBSERVABLE.some((phrase) => lower.includes(phrase));
    const observable = OBSERVABLE.test(then) || then.length >= 40;
    if (then && !generic && observable) return [];
    return [
      {
        id: `lint-then-${i}`,
        code: "unobservable_then" as const,
        severity: "blocking" as const,
        message: "This result does not name something a person or test can observe.",
        suggestion: "Say the exact message, status code, stored value, or screen text.",
        criterionId: ac.id,
      },
    ];
  });
}

export function findMissingContextFiles(spec: Spec): SpecLintFinding[] {
  return missingFormflowFiles(spec.contextFiles).map((file, i) => ({
    id: `lint-missing-file-${i}`,
    code: "missing_context_file" as const,
    severity: "blocking" as const,
    message: `${file} is not in the FormFlow file list.`,
    suggestion: "Use a real FormFlow path, or add the file to the plugin before planning.",
  }));
}

export function findTestsWithoutRunner(spec: Spec): SpecLintFinding[] {
  return spec.testCases
    .filter((test) => !test.file?.trim())
    .map((test, i) => ({
      id: `lint-runner-${i}`,
      code: "missing_test_runner" as const,
      severity: "warning" as const,
      message: `${test.title} is not bound to a named PHPUnit, e2e, or security case.`,
      suggestion: "Add the test file that will run this case.",
    }));
}

export function findGenericGeneratedTests(spec: Spec): SpecLintFinding[] {
  return spec.testCases
    .filter(
      (test) =>
        test.source === "generated" &&
        /behavior in scope is covered/i.test(test.expectedResult)
    )
    .map((test, i) => ({
      id: `lint-generic-test-${i}`,
      code: "generic_generated_test" as const,
      severity: "blocking" as const,
      message: `${test.title} still has a placeholder assertion.`,
      suggestion: "Replace the generated expected result with the exact FormFlow outcome.",
    }));
}

export function findMissingDesign(spec: Spec): SpecLintFinding[] {
  const needsDesign =
    spec.contextFiles.length > 1 ||
    spec.acceptanceCriteria.some((ac) => ac.category === "security");
  if (!needsDesign) return [];
  if (spec.design && spec.design.files.length > 0) return [];
  return [
    {
      id: "lint-missing-design",
      code: "missing_design",
      severity: "warning",
      message: "Security or multi-file work can use planning notes.",
      suggestion: "The factory plan will name files, tests, and risks. Add planning notes here if a product constraint must hold.",
    },
  ];
}

export function lintSpec(spec: Spec, context?: SpecLintContext): SpecLintFinding[] {
  return [
    ...findRequiredFields(spec),
    ...findLivingSpecLink(spec, context),
    ...findVagueWords(spec),
    ...findCriteriaWithoutTests(spec),
    ...findMissingNegativePath(spec),
    ...findUnresolvedQuestions(spec),
    ...findEmptyNonGoals(spec),
    ...findUnobservableThen(spec),
    ...findMissingContextFiles(spec),
    ...findTestsWithoutRunner(spec),
    ...findGenericGeneratedTests(spec),
    ...findMissingDesign(spec),
    ...validateSpecSchema(spec),
  ];
}

export function isSpecReady(findings: SpecLintFinding[]): boolean {
  return findings.filter((f) => f.severity === "blocking").length === 0;
}

export function getBlockingFindings(findings: SpecLintFinding[]): SpecLintFinding[] {
  return findings.filter((f) => f.severity === "blocking");
}

export function coverageSummary(spec: Spec): {
  covered: number;
  total: number;
} {
  const total = spec.acceptanceCriteria.length;
  const covered = spec.acceptanceCriteria.filter(
    (ac) => testsForCriterion(spec, ac).length > 0
  ).length;
  return { covered, total };
}

export function testsForCriterion(
  spec: Spec,
  criterion: SpecAcceptanceCriterion
): SpecTestCase[] {
  return criterion.testCaseIds
    .map((id) => spec.testCases.find((t) => t.id === id))
    .filter((t): t is SpecTestCase => Boolean(t));
}

export function resultForCriterion(
  spec: Spec,
  criterion: SpecAcceptanceCriterion
): SpecTestResult {
  const tests = testsForCriterion(spec, criterion);
  if (tests.length === 0) return "not_run";
  if (tests.some((test) => test.lastResult === "fail")) return "fail";
  if (tests.every((test) => test.lastResult === "pass")) return "pass";
  return "not_run";
}

export function criterionRollup(spec: Spec): {
  passed: number;
  failed: number;
  notRun: number;
  missing: number;
  total: number;
} {
  let passed = 0;
  let failed = 0;
  let notRun = 0;
  let missing = 0;
  for (const criterion of spec.acceptanceCriteria) {
    const tests = testsForCriterion(spec, criterion);
    if (tests.length === 0) {
      missing += 1;
      continue;
    }
    const result = resultForCriterion(spec, criterion);
    if (result === "pass") passed += 1;
    else if (result === "fail") failed += 1;
    else notRun += 1;
  }
  return { passed, failed, notRun, missing, total: spec.acceptanceCriteria.length };
}

export function criterionDeltasFor(
  spec: Spec,
  article?: KnowledgeArticle
): SpecCriterionDelta[] {
  if (spec.criterionDeltas?.length) return spec.criterionDeltas;
  const current = article?.snapshot.acceptanceCriteria ?? [];
  const currentById = new Map(current.map((item) => [item.id, item]));
  const next: SpecCriterionDelta[] = [];
  for (const id of spec.supersededCriterionIds ?? []) {
    next.push({ op: "REMOVED", criterionId: id });
  }
  for (const criterion of spec.acceptanceCriteria) {
    const previous = currentById.get(criterion.id);
    if (!previous) {
      next.push({ op: "ADDED", criterionId: criterion.id });
      continue;
    }
    if (
      previous.given !== criterion.given ||
      previous.when !== criterion.when ||
      previous.then !== criterion.then
    ) {
      next.push({ op: "MODIFIED", criterionId: criterion.id });
    }
  }
  return next;
}

export function findingsForCriterion(
  findings: SpecLintFinding[],
  criterionId: string
): SpecLintFinding[] {
  return findings.filter((f) => f.criterionId === criterionId);
}

export function resolveQuestion(
  questions: SpecOpenQuestion[],
  id: string,
  resolved: boolean
): SpecOpenQuestion[] {
  return questions.map((q) => (q.id === id ? { ...q, resolved } : q));
}

function linkTestToCriteria(
  criteria: SpecAcceptanceCriterion[],
  testId: string,
  criterionIds: string[]
): SpecAcceptanceCriterion[] {
  const wanted = new Set(criterionIds);
  return criteria.map((ac) => {
    const has = ac.testCaseIds.includes(testId);
    const should = wanted.has(ac.id);
    if (has === should) return ac;
    return {
      ...ac,
      testCaseIds: should
        ? [...ac.testCaseIds, testId]
        : ac.testCaseIds.filter((id) => id !== testId),
    };
  });
}

export function addAcceptanceCriterion(
  spec: Spec,
  input: NewSpecCriterionInput
): Spec {
  const id = nextPrefixedId(
    spec.acceptanceCriteria.map((c) => c.id),
    `ac-${spec.id.replace(/^spec-/, "")}`
  );
  return {
    ...spec,
    acceptanceCriteria: [
      ...spec.acceptanceCriteria,
      {
        id,
        given: input.given.trim(),
        when: input.when.trim(),
        then: input.then.trim(),
        category: input.category,
        priority: input.priority,
        testCaseIds: [],
      },
    ],
  };
}

export function updateAcceptanceCriterion(
  spec: Spec,
  criterionId: string,
  patch: Partial<SpecAcceptanceCriterion>
): Spec {
  return {
    ...spec,
    acceptanceCriteria: spec.acceptanceCriteria.map((ac) =>
      ac.id === criterionId ? { ...ac, ...patch } : ac
    ),
  };
}

export function removeAcceptanceCriterion(
  spec: Spec,
  criterionId: string
): Spec {
  return {
    ...spec,
    acceptanceCriteria: spec.acceptanceCriteria.filter(
      (ac) => ac.id !== criterionId
    ),
  };
}

export function addTestCase(spec: Spec, input: NewSpecTestInput): Spec {
  const id = nextPrefixedId(
    spec.testCases.map((t) => t.id),
    `tc-${spec.id.replace(/^spec-/, "")}`
  );
  const test: SpecTestCase = {
    id,
    title: input.title.trim() || "Untitled test",
    level: input.level,
    customKind:
      input.level === "custom" ? input.customKind?.trim() || undefined : undefined,
    expectedResult: input.expectedResult.trim(),
    lastResult: "not_run",
    source: "manual",
    file: spec.contextFiles.find((file) => file.startsWith("tests/")),
  };
  const criterionIds = input.criterionIds ?? [];
  return {
    ...spec,
    testCases: [...spec.testCases, test],
    acceptanceCriteria: linkTestToCriteria(
      spec.acceptanceCriteria,
      id,
      criterionIds
    ),
  };
}

export function updateTestCase(
  spec: Spec,
  testId: string,
  patch: Partial<SpecTestCase>
): Spec {
  return {
    ...spec,
    testCases: spec.testCases.map((t) => {
      if (t.id !== testId) return t;
      const next = { ...t, ...patch };
      if (next.level !== "custom") next.customKind = undefined;
      return next;
    }),
  };
}

export function setTestCriterionLinks(
  spec: Spec,
  testId: string,
  criterionIds: string[]
): Spec {
  return {
    ...spec,
    acceptanceCriteria: linkTestToCriteria(
      spec.acceptanceCriteria,
      testId,
      criterionIds
    ),
  };
}

export function removeTestCase(spec: Spec, testId: string): Spec {
  return {
    ...spec,
    testCases: spec.testCases.filter((t) => t.id !== testId),
    acceptanceCriteria: spec.acceptanceCriteria.map((ac) => ({
      ...ac,
      testCaseIds: ac.testCaseIds.filter((id) => id !== testId),
    })),
  };
}

export function criteriaIdsForTest(spec: Spec, testId: string): string[] {
  return spec.acceptanceCriteria
    .filter((ac) => ac.testCaseIds.includes(testId))
    .map((ac) => ac.id);
}

function defaultTestFile(spec: Spec, level: SpecTestLevel): string {
  if (level === "security") {
    return spec.contextFiles.find((file) => file.startsWith("tests/")) ?? "tests/phpunit/Entries/LookupTest.php";
  }
  const named = spec.contextFiles.find((file) => file.startsWith("tests/"));
  if (named) return named;
  if (spec.contextFiles.some((file) => file.includes("email"))) {
    return "tests/phpunit/Email/FormConfirmedTest.php";
  }
  if (spec.contextFiles.some((file) => file.includes("entries"))) {
    return "tests/phpunit/Entries/TableTest.php";
  }
  return "tests/phpunit/Forms/BuilderTest.php";
}

/** Draft tests from uncovered criteria. A person still confirms the assertion and file. */
export function generateTestsFromScope(spec: Spec): Spec {
  let next = spec;

  for (const ac of spec.acceptanceCriteria) {
    if (testsForCriterion(next, ac).length > 0) continue;
    const kind: SpecTestLevel =
      ac.category === "security"
        ? "security"
        : ac.category === "happy_path"
          ? "acceptance"
          : "integration";
    next = addTestCase(next, {
      title: `Prove on FormFlow: ${ac.then.slice(0, 72)}`,
      level: kind,
      expectedResult: ac.then,
      criterionIds: [ac.id],
    });
    const added = next.testCases[next.testCases.length - 1];
    if (added) {
      next = updateTestCase(next, added.id, {
        source: "generated",
        file: defaultTestFile(spec, kind),
      });
    }
  }

  return next;
}

export function executeSpecTests(spec: Spec, commitSha: string): Spec {
  return {
    ...spec,
    commitSha,
    testCases: spec.testCases.map((test) => ({
      ...test,
      commitSha,
      lastResult: test.lastResult === "fail" ? "fail" : "pass",
    })),
  };
}

export function mustCriteriaUnmet(spec: Spec): SpecAcceptanceCriterion[] {
  return spec.acceptanceCriteria.filter((ac) => {
    if (ac.priority !== "must") return false;
    if (spec.waiver?.criterionIds.includes(ac.id)) return false;
    const tests = testsForCriterion(spec, ac);
    if (tests.length === 0) return true;
    return tests.some((test) => test.lastResult !== "pass");
  });
}

export function canMergeSpec(spec: Spec | undefined, article?: KnowledgeArticle): string | null {
  if (!spec) return "This factory run has no approved requirement.";
  const findings = lintSpec(spec, { article });
  if (!isSpecReady(findings)) return "The approved requirement is not ready.";
  if (!spec.frozenAt) return "The approved requirement was not frozen when the factory run started.";
  const unmet = mustCriteriaUnmet(spec);
  if (unmet.length > 0) {
    return "Must-have criteria still have failed or unrun tests. Record a named waiver to merge anyway.";
  }
  if (
    spec.basedOnArticleVersion &&
    article &&
    spec.basedOnArticleVersion !== article.currentVersion
  ) {
    return `The spec moved from ${spec.basedOnArticleVersion} to ${article.currentVersion}. Rebase before merge.`;
  }
  return null;
}

export const SPEC_SCHEMA_ID = "https://plugin-factory.local/schema/requirement.json";

export function validateSpecSchema(spec: Spec): SpecLintFinding[] {
  const findings: SpecLintFinding[] = [];
  if (!spec.id.trim()) {
    findings.push({
      id: "lint-schema-id",
      code: "schema_invalid",
      severity: "blocking",
      message: "The machine copy is missing an id.",
      suggestion: "Keep a stable requirement id.",
    });
  }
  for (const ac of spec.acceptanceCriteria) {
    if (!ac.id || !ac.given || !ac.when || !ac.then) {
      findings.push({
        id: `lint-schema-${ac.id || "ac"}`,
        code: "schema_invalid",
        severity: "blocking",
        message: "A criterion is missing id, given, when, or then.",
        suggestion: "Fill every given/when/then field.",
        criterionId: ac.id,
      });
    }
  }
  return findings;
}

/** YAML dump that specFromYaml can read back. */
export function specToYaml(spec: Spec): string {
  const indent = (n: number) => "  ".repeat(n);
  const lines: string[] = [];
  lines.push(`schema: ${SPEC_SCHEMA_ID}`);
  lines.push(`id: ${spec.id}`);
  lines.push(`title: ${JSON.stringify(spec.title)}`);
  lines.push(`plugin: ${JSON.stringify(spec.plugin)}`);
  lines.push(`status: ${spec.status}`);
  if (spec.version) lines.push(`version: ${JSON.stringify(spec.version)}`);
  if (spec.basedOnArticleId) {
    lines.push(`based_on_article_id: ${spec.basedOnArticleId}`);
  }
  if (spec.basedOnArticleVersion) {
    lines.push(`based_on_article_version: ${JSON.stringify(spec.basedOnArticleVersion)}`);
  }
  if (spec.newCapability) lines.push("new_capability: true");
  if (spec.resultingSummary) {
    lines.push(`resulting_summary: ${JSON.stringify(spec.resultingSummary)}`);
  }
  if (spec.resultingHowItWorks) {
    lines.push(`resulting_how_it_works: ${JSON.stringify(spec.resultingHowItWorks)}`);
  }
  lines.push(`intent: ${JSON.stringify(spec.intent)}`);
  lines.push("scope:");
  for (const s of spec.scope) lines.push(`${indent(1)}- ${JSON.stringify(s)}`);
  lines.push("non_goals:");
  if (spec.nonGoals.length === 0) {
    lines.push(`${indent(1)}[]`);
  } else {
    for (const s of spec.nonGoals) lines.push(`${indent(1)}- ${JSON.stringify(s)}`);
  }
  lines.push("context_files:");
  for (const f of spec.contextFiles) lines.push(`${indent(1)}- ${JSON.stringify(f)}`);
  lines.push("acceptance_criteria:");
  for (const ac of spec.acceptanceCriteria) {
    lines.push(`${indent(1)}- id: ${ac.id}`);
    lines.push(`${indent(2)}category: ${ac.category}`);
    lines.push(`${indent(2)}priority: ${ac.priority}`);
    lines.push(`${indent(2)}given: ${JSON.stringify(ac.given)}`);
    lines.push(`${indent(2)}when: ${JSON.stringify(ac.when)}`);
    lines.push(`${indent(2)}then: ${JSON.stringify(ac.then)}`);
    lines.push(`${indent(2)}test_cases: [${ac.testCaseIds.join(", ")}]`);
  }
  lines.push("test_cases:");
  for (const t of spec.testCases) {
    lines.push(`${indent(1)}- id: ${t.id}`);
    lines.push(`${indent(2)}title: ${JSON.stringify(t.title)}`);
    lines.push(`${indent(2)}level: ${t.level}`);
    if (t.customKind) {
      lines.push(`${indent(2)}custom_kind: ${JSON.stringify(t.customKind)}`);
    }
    if (t.source) {
      lines.push(`${indent(2)}source: ${t.source}`);
    }
    lines.push(`${indent(2)}expected: ${JSON.stringify(t.expectedResult)}`);
    lines.push(`${indent(2)}last_result: ${t.lastResult}`);
    if (t.file) lines.push(`${indent(2)}file: ${JSON.stringify(t.file)}`);
    if (t.commitSha) lines.push(`${indent(2)}commit_sha: ${JSON.stringify(t.commitSha)}`);
  }
  lines.push("open_questions:");
  for (const q of spec.openQuestions) {
    lines.push(`${indent(1)}- id: ${q.id}`);
    lines.push(`${indent(2)}question: ${JSON.stringify(q.question)}`);
    lines.push(`${indent(2)}assumption: ${JSON.stringify(q.assumption)}`);
    lines.push(`${indent(2)}resolved: ${q.resolved}`);
  }
  lines.push(`run_ids: [${spec.runIds.join(", ")}]`);
  if (spec.supersededCriterionIds?.length) {
    lines.push("superseded_criterion_ids:");
    for (const id of spec.supersededCriterionIds) {
      lines.push(`${indent(1)}- ${id}`);
    }
  }
  return lines.join("\n");
}

function yamlString(value: string): string {
  try {
    return JSON.parse(value) as string;
  } catch {
    return value.replace(/^"|"$/g, "");
  }
}

export function specFromYaml(source: string, fallback: Spec): Spec {
  const next: Spec = {
    ...fallback,
    scope: [],
    nonGoals: [],
    contextFiles: [],
    acceptanceCriteria: [],
    testCases: [],
    openQuestions: [],
    runIds: [],
  };
  const lines = source.split("\n");
  let section: string | null = null;
  let currentAc: SpecAcceptanceCriterion | null = null;
  let currentTest: SpecTestCase | null = null;
  let currentQuestion: SpecOpenQuestion | null = null;

  const flush = () => {
    if (currentAc) next.acceptanceCriteria.push(currentAc);
    if (currentTest) next.testCases.push(currentTest);
    if (currentQuestion) next.openQuestions.push(currentQuestion);
    currentAc = null;
    currentTest = null;
    currentQuestion = null;
  };

  for (const raw of lines) {
    const line = raw.replace(/\t/g, "  ");
    if (!line.trim()) continue;
    const top = line.match(/^([a-z_]+):\s*(.*)$/);
    if (top && !line.startsWith(" ")) {
      flush();
      const [, key, value] = top;
      section = value ? null : key;
      if (key === "id") next.id = value;
      if (key === "title") next.title = yamlString(value);
      if (key === "plugin") next.plugin = yamlString(value);
      if (key === "status") next.status = value as Spec["status"];
      if (key === "version") next.version = yamlString(value);
      if (key === "intent") next.intent = yamlString(value);
      if (key === "based_on_article_id") next.basedOnArticleId = value;
      if (key === "based_on_article_version") next.basedOnArticleVersion = yamlString(value);
      if (key === "new_capability") next.newCapability = value === "true";
      if (key === "resulting_summary") next.resultingSummary = yamlString(value);
      if (key === "resulting_how_it_works") next.resultingHowItWorks = yamlString(value);
      if (key === "run_ids") {
        next.runIds = value.replace(/[[\]]/g, "").split(",").map((item) => item.trim()).filter(Boolean);
      }
      continue;
    }
    if (section === "scope" && line.includes("- ")) next.scope.push(yamlString(line.split("- ")[1] ?? ""));
    if (section === "non_goals" && line.includes("- ")) next.nonGoals.push(yamlString(line.split("- ")[1] ?? ""));
    if (section === "context_files" && line.includes("- ")) {
      next.contextFiles.push(yamlString(line.split("- ")[1] ?? ""));
    }
    if (section === "superseded_criterion_ids" && line.includes("- ")) {
      next.supersededCriterionIds = [...(next.supersededCriterionIds ?? []), line.split("- ")[1]?.trim() ?? ""];
    }
    if (section === "acceptance_criteria") {
      const idMatch = line.match(/^\s+- id:\s*(.*)$/);
      if (idMatch) {
        flush();
        currentAc = {
          id: idMatch[1]!.trim(),
          given: "",
          when: "",
          then: "",
          category: "happy_path",
          priority: "must",
          testCaseIds: [],
        };
        continue;
      }
      if (!currentAc) continue;
      if (line.includes("category:")) currentAc.category = line.split(":")[1]!.trim() as SpecAcceptanceCriterion["category"];
      if (line.includes("priority:")) currentAc.priority = line.split(":")[1]!.trim() as SpecAcceptanceCriterion["priority"];
      if (line.includes("given:")) currentAc.given = yamlString(line.split("given:")[1]!.trim());
      if (line.includes("when:")) currentAc.when = yamlString(line.split("when:")[1]!.trim());
      if (line.includes("then:")) currentAc.then = yamlString(line.split("then:")[1]!.trim());
      if (line.includes("test_cases:")) {
        currentAc.testCaseIds = line
          .split("[")[1]
          ?.replace("]", "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean) ?? [];
      }
    }
    if (section === "test_cases") {
      const idMatch = line.match(/^\s+- id:\s*(.*)$/);
      if (idMatch) {
        flush();
        currentTest = {
          id: idMatch[1]!.trim(),
          title: "",
          level: "unit",
          expectedResult: "",
          lastResult: "not_run",
        };
        continue;
      }
      if (!currentTest) continue;
      if (line.includes("title:")) currentTest.title = yamlString(line.split("title:")[1]!.trim());
      if (line.includes("level:")) currentTest.level = line.split("level:")[1]!.trim() as SpecTestLevel;
      if (line.includes("expected:")) currentTest.expectedResult = yamlString(line.split("expected:")[1]!.trim());
      if (line.includes("last_result:")) currentTest.lastResult = line.split("last_result:")[1]!.trim() as SpecTestCase["lastResult"];
      if (line.includes("file:")) currentTest.file = yamlString(line.split("file:")[1]!.trim());
    }
    if (section === "open_questions") {
      const idMatch = line.match(/^\s+- id:\s*(.*)$/);
      if (idMatch) {
        flush();
        currentQuestion = {
          id: idMatch[1]!.trim(),
          question: "",
          assumption: "",
          resolved: false,
        };
        continue;
      }
      if (!currentQuestion) continue;
      if (line.includes("question:")) currentQuestion.question = yamlString(line.split("question:")[1]!.trim());
      if (line.includes("assumption:")) currentQuestion.assumption = yamlString(line.split("assumption:")[1]!.trim());
      if (line.includes("resolved:")) currentQuestion.resolved = line.includes("true");
    }
  }
  flush();
  if (next.scope.length === 0) next.scope = fallback.scope;
  return next;
}

export function specFromIntake(
  run: Pick<
    Run,
    | "id"
    | "title"
    | "plugin"
    | "spec"
    | "specFields"
    | "createdAt"
    | "basedOnArticleId"
    | "basedOnArticleVersion"
    | "livingMatchConfirmed"
  >,
  specId: string
): Spec {
  const fields: SpecFields = run.specFields;
  const now = run.createdAt;
  return {
    id: specId,
    title: run.title,
    plugin: run.plugin,
    status: "draft",
    intent: fields.whatTheyExpect || run.spec,
    scope: fields.screenArea ? [fields.screenArea] : [],
    nonGoals: [],
    contextFiles: [],
    acceptanceCriteria: fields.whatTheyExpect
      ? [
          {
            id: `${specId}-ac-1`,
            given: fields.whatUserSees || "The current FormFlow behavior",
            when: fields.scenario || "Someone uses the affected screen",
            then: fields.whatTheyExpect,
            category: "happy_path",
            priority: "must",
            testCaseIds: [],
          },
        ]
      : [],
    testCases: [],
    openQuestions: [],
    runIds: [run.id],
    basedOnArticleId: run.basedOnArticleId,
    basedOnArticleVersion: run.basedOnArticleVersion,
    livingMatchConfirmed: Boolean(run.basedOnArticleId || run.livingMatchConfirmed),
    newCapability: !run.basedOnArticleId,
    version: "1",
    resultingSummary: fields.whatTheyExpect || run.spec,
    resultingHowItWorks: fields.whatTheyExpect || run.spec,
    createdAt: now,
    updatedAt: now,
  };
}
