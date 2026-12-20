import type {
  Run,
  Spec,
  SpecAcceptanceCriterion,
  SpecFields,
  SpecLintFinding,
  SpecOpenQuestion,
  SpecTestCase,
  SpecTestLevel,
} from "./types";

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

export function lintSpec(spec: Spec): SpecLintFinding[] {
  return [
    ...findVagueWords(spec),
    ...findCriteriaWithoutTests(spec),
    ...findMissingNegativePath(spec),
    ...findUnresolvedQuestions(spec),
    ...findEmptyNonGoals(spec),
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

/** Simulate AI proposing tests from scope and uncovered criteria. */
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
      title: `Prove: ${ac.then.slice(0, 72)}`,
      level: kind,
      expectedResult: ac.then,
      criterionIds: [ac.id],
    });
    const added = next.testCases[next.testCases.length - 1];
    if (added) {
      next = updateTestCase(next, added.id, { source: "generated" });
    }
  }

  for (const item of spec.scope) {
    const needle = item.trim();
    if (!needle) continue;
    const already = next.testCases.some((t) =>
      t.title.toLowerCase().includes(needle.toLowerCase().slice(0, 40))
    );
    if (already) continue;
    next = addTestCase(next, {
      title: `Scope: ${needle.slice(0, 72)}`,
      level: "acceptance",
      expectedResult: `Behavior in scope is covered: ${needle}`,
    });
    const added = next.testCases[next.testCases.length - 1];
    if (added) {
      next = updateTestCase(next, added.id, { source: "generated" });
    }
  }

  return next;
}

/** Simple YAML dump for the read-only Monaco tab — not a full serializer. */
export function specToYaml(spec: Spec): string {
  const indent = (n: number) => "  ".repeat(n);
  const lines: string[] = [];
  lines.push(`id: ${spec.id}`);
  lines.push(`title: ${JSON.stringify(spec.title)}`);
  lines.push(`plugin: ${JSON.stringify(spec.plugin)}`);
  lines.push(`status: ${spec.status}`);
  if (spec.basedOnArticleId) {
    lines.push(`based_on_article_id: ${spec.basedOnArticleId}`);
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
  }
  lines.push("open_questions:");
  for (const q of spec.openQuestions) {
    lines.push(`${indent(1)}- id: ${q.id}`);
    lines.push(`${indent(2)}question: ${JSON.stringify(q.question)}`);
    lines.push(`${indent(2)}assumption: ${JSON.stringify(q.assumption)}`);
    lines.push(`${indent(2)}resolved: ${q.resolved}`);
  }
  lines.push(`run_ids: [${spec.runIds.join(", ")}]`);
  return lines.join("\n");
}

export function specFromIntake(
  run: Pick<
    Run,
    "id" | "title" | "plugin" | "spec" | "specFields" | "createdAt" | "basedOnArticleId"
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
    createdAt: now,
    updatedAt: now,
  };
}
