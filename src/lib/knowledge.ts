import { shiftDates } from "./clock";
import {
  KNOWLEDGE_ARTICLES,
  KNOWLEDGE_GLOSSARY,
  KNOWLEDGE_REQUEST_MAP,
  KNOWLEDGE_SPEC_MAP,
} from "./knowledge-catalog";
import { groupRequests, requestIdFor } from "./requests";
import type {
  KnowledgeArea,
  KnowledgeArticle,
  KnowledgeCatalog,
  KnowledgeChange,
  KnowledgeCriterion,
  KnowledgeRequestPhase,
  KnowledgeRequestSpec,
  KnowledgeSnapshot,
  KnowledgeVersion,
  Run,
  Spec,
} from "./types";

const AREA_KEYWORDS: { area: KnowledgeArea; articleId: string; words: string[] }[] = [
  { area: "emails", articleId: "kb-confirmation-email", words: ["confirmation email", "time zone", "timezone"] },
  { area: "emails", articleId: "kb-admin-email", words: ["admin notification", "spam check", "admin email"] },
  { area: "settings", articleId: "kb-license", words: ["license"] },
  { area: "settings", articleId: "kb-settings", words: ["settings"] },
  { area: "submissions", articleId: "kb-rest-submit", words: ["rate limit", "rest route", "formflow/v1"] },
  { area: "security", articleId: "kb-entry-lookup", words: ["sql", "lookup", "entries_by_email"] },
  { area: "entries", articleId: "kb-entries", words: ["entries", "csv", "tooltip", "truncate"] },
  { area: "embed", articleId: "kb-form-picker", words: ["picker", "unpublished"] },
  { area: "embed", articleId: "kb-form-embed", words: ["embed", "footer"] },
  { area: "forms", articleId: "kb-multistep", words: ["multi-step", "progress"] },
  { area: "forms", articleId: "kb-closed-forms", words: ["closed"] },
  { area: "forms", articleId: "kb-uploads", words: ["upload", "mb/kb", "file-size"] },
  { area: "forms", articleId: "kb-form-builder", words: ["delete a form", "forms list", "form builder"] },
];

export const knowledgeAreaLabel: Record<KnowledgeArea, string> = {
  forms: "Forms",
  embed: "Embed",
  submissions: "Submissions",
  emails: "Emails",
  entries: "Entries",
  settings: "Settings",
  security: "Security",
};

export const knowledgeStatusLabel: Record<KnowledgeArticle["status"], string> = {
  current: "Current",
  proposed: "Proposed change",
  draft: "Draft",
};

export const knowledgePhaseLabel: Record<KnowledgeRequestPhase, string> = {
  draft: "Draft spec",
  proposed: "Proposed change",
  published: "Published",
};

function cloneArticle(article: KnowledgeArticle): KnowledgeArticle {
  return {
    ...article,
    snapshot: cloneSnapshot(article.snapshot),
    versions: article.versions.map((item) => ({
      ...item,
      snapshot: cloneSnapshot(item.snapshot),
    })),
    proposedChanges: [],
    relatedRequestIds: [...article.relatedRequestIds],
    relatedSpecIds: [...article.relatedSpecIds],
    relatedArticleIds: [...article.relatedArticleIds],
  };
}

function cloneSnapshot(snapshot: KnowledgeSnapshot): KnowledgeSnapshot {
  return {
    ...snapshot,
    scope: [...snapshot.scope],
    nonGoals: [...snapshot.nonGoals],
    acceptanceCriteria: snapshot.acceptanceCriteria.map((item) => ({ ...item })),
    testCases: snapshot.testCases.map((item) => ({ ...item })),
    contextFiles: [...snapshot.contextFiles],
    decisions: snapshot.decisions.map((item) => ({ ...item })),
  };
}

export function bumpVersion(version: string): string {
  const match = version.match(/^(\d+)\.(\d+)$/);
  if (!match) return "1.1";
  return `${match[1]}.${Number(match[2]) + 1}`;
}

export function snapshotFromSpec(spec: Spec): KnowledgeSnapshot {
  return {
    title: spec.title,
    summary: spec.intent,
    howItWorks: spec.intent,
    scope: [...spec.scope],
    nonGoals: [...spec.nonGoals],
    acceptanceCriteria: spec.acceptanceCriteria.map((ac) => ({
      id: ac.id,
      given: ac.given,
      when: ac.when,
      then: ac.then,
      category: ac.category,
      priority: ac.priority,
    })),
    testCases: spec.testCases.map((test) => ({
      id: test.id,
      title: test.title,
      expectedResult: test.expectedResult,
    })),
    contextFiles: [...spec.contextFiles],
    decisions: spec.openQuestions.map((question) => ({
      id: question.id,
      question: question.question,
      decision: question.assumption,
    })),
  };
}

export function snapshotFromRun(run: Run): KnowledgeSnapshot {
  const clarify = run.stages.find((stage) => stage.key === "clarify");
  const criteria: KnowledgeCriterion[] = (clarify?.acceptanceCriteria ?? [])
    .filter((item) => item.confirmed)
    .map((item, index) => ({
      id: item.id || `${run.id}-ac-${index + 1}`,
      given: run.specFields.whatUserSees || "The current FormFlow behavior",
      when: run.specFields.scenario || "Someone uses the affected screen",
      then: item.text,
      category: "happy_path" as const,
      priority: "must" as const,
    }));

  if (criteria.length === 0 && run.specFields.whatTheyExpect) {
    criteria.push({
      id: `${run.id}-ac-1`,
      given: run.specFields.whatUserSees || "The current FormFlow behavior",
      when: run.specFields.scenario || "Someone uses the affected screen",
      then: run.specFields.whatTheyExpect,
      category: "happy_path",
      priority: "must",
    });
  }

  return {
    title: run.title,
    summary: run.specFields.whatTheyExpect || run.spec,
    howItWorks: run.spec,
    scope: run.specFields.screenArea ? [run.specFields.screenArea] : [],
    nonGoals: [],
    acceptanceCriteria: criteria,
    testCases: [],
    contextFiles: [],
    decisions: [],
  };
}

export function snapshotToMarkdown(snapshot: KnowledgeSnapshot): string {
  const lines = [
    `# ${snapshot.title}`,
    "",
    snapshot.summary,
    "",
    "## How it works",
    snapshot.howItWorks,
    "",
    "## In scope",
    ...(snapshot.scope.length ? snapshot.scope.map((item) => `- ${item}`) : ["- None listed"]),
    "",
    "## Out of scope",
    ...(snapshot.nonGoals.length ? snapshot.nonGoals.map((item) => `- ${item}`) : ["- None listed"]),
    "",
    "## Acceptance criteria",
  ];

  if (snapshot.acceptanceCriteria.length === 0) {
    lines.push("None listed.");
  } else {
    for (const ac of snapshot.acceptanceCriteria) {
      lines.push(`- Given ${ac.given}; when ${ac.when}; then ${ac.then}`);
    }
  }

  lines.push("", "## Tests");
  if (snapshot.testCases.length === 0) {
    lines.push("None listed.");
  } else {
    for (const test of snapshot.testCases) {
      lines.push(`- ${test.title}: ${test.expectedResult}`);
    }
  }

  if (snapshot.decisions.length > 0) {
    lines.push("", "## Decisions");
    for (const decision of snapshot.decisions) {
      lines.push(`- ${decision.question} → ${decision.decision}`);
    }
  }

  return lines.join("\n");
}

function specForRequest(specs: Spec[], runs: Run[], requestId: string): Spec | undefined {
  const requestRuns = runs.filter((run) => requestIdFor(run) === requestId);
  const specIds = new Set(
    requestRuns.map((run) => run.specId).filter((id): id is string => Boolean(id))
  );
  return specs.find(
    (spec) => specIds.has(spec.id) || spec.runIds.some((id) => requestRuns.some((run) => run.id === id))
  );
}

export function matchArticleId(run: Run, spec?: Spec): string | undefined {
  if (spec?.basedOnArticleId) return spec.basedOnArticleId;
  if (run.basedOnArticleId) return run.basedOnArticleId;
  if (spec && KNOWLEDGE_SPEC_MAP[spec.id]) return KNOWLEDGE_SPEC_MAP[spec.id];
  const requestId = requestIdFor(run);
  if (KNOWLEDGE_REQUEST_MAP[requestId]) return KNOWLEDGE_REQUEST_MAP[requestId];
  if (KNOWLEDGE_REQUEST_MAP[run.id]) return KNOWLEDGE_REQUEST_MAP[run.id];

  const haystack = `${run.title} ${run.spec} ${run.specFields.screenArea} ${spec?.title ?? ""} ${spec?.intent ?? ""}`.toLowerCase();
  for (const hint of AREA_KEYWORDS) {
    if (hint.words.some((word) => haystack.includes(word))) return hint.articleId;
  }
  return undefined;
}

function phaseForRun(run: Run): KnowledgeRequestPhase {
  if (run.status === "merged") return "published";
  if (run.status === "draft") return "draft";
  return "proposed";
}

function publishedRequestIds(article: KnowledgeArticle): Set<string> {
  return new Set(
    article.versions
      .map((version) => version.requestId)
      .filter((id): id is string => Boolean(id))
  );
}

function applyPublishedChange(
  article: KnowledgeArticle,
  change: KnowledgeSnapshot,
  meta: { requestId: string; specId?: string; publishedAt: string; note: string }
): void {
  const nextVersion = bumpVersion(article.currentVersion);
  const nextSnapshot: KnowledgeSnapshot = {
    title: article.title,
    summary: change.summary || article.summary,
    howItWorks: `${article.howItWorks} After “${change.title}” shipped: ${change.howItWorks}`,
    scope: unique([...article.snapshot.scope, ...change.scope]),
    nonGoals: unique([...article.snapshot.nonGoals, ...change.nonGoals]),
    acceptanceCriteria: mergeById(article.snapshot.acceptanceCriteria, change.acceptanceCriteria),
    testCases: mergeById(article.snapshot.testCases, change.testCases),
    contextFiles: unique([...article.snapshot.contextFiles, ...change.contextFiles]),
    decisions: mergeById(article.snapshot.decisions, change.decisions),
  };

  const version: KnowledgeVersion = {
    version: nextVersion,
    publishedAt: meta.publishedAt,
    note: meta.note,
    source: "request",
    requestId: meta.requestId,
    specId: meta.specId,
    snapshot: nextSnapshot,
  };

  article.versions = [...article.versions, version];
  article.currentVersion = nextVersion;
  article.snapshot = nextSnapshot;
  article.summary = nextSnapshot.summary;
  article.howItWorks = nextSnapshot.howItWorks;
  article.source = "request";
  article.updatedAt = meta.publishedAt;
}

function unique(items: string[]): string[] {
  return [...new Set(items.filter(Boolean))];
}

function mergeById<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const map = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) map.set(item.id, item);
  return [...map.values()];
}

function newArticleFromRequest(
  run: Run,
  snapshot: KnowledgeSnapshot,
  spec?: Spec
): KnowledgeArticle {
  const requestId = requestIdFor(run);
  return {
    id: `kb-req-${requestId}`,
    title: snapshot.title,
    area: "forms",
    status: run.status === "merged" ? "current" : run.status === "draft" ? "draft" : "proposed",
    source: "request",
    summary: snapshot.summary,
    howItWorks: snapshot.howItWorks,
    currentVersion: run.status === "merged" ? "1.0" : "0.1",
    snapshot,
    versions:
      run.status === "merged"
        ? [
            {
              version: "1.0",
              publishedAt: run.createdAt,
              note: `Published from request “${run.title}”.`,
              source: "request",
              requestId,
              specId: spec?.id,
              snapshot,
            },
          ]
        : [],
    proposedChanges: [],
    relatedRequestIds: [requestId],
    relatedSpecIds: spec ? [spec.id] : [],
    relatedArticleIds: [],
    updatedAt: spec?.updatedAt ?? run.createdAt,
  };
}

export function buildKnowledge(runs: Run[], specs: Spec[]): KnowledgeCatalog {
  const articles = shiftDates(KNOWLEDGE_ARTICLES.map(cloneArticle));
  const byId = new Map(articles.map((article) => [article.id, article]));
  const requestSpecs: KnowledgeRequestSpec[] = [];

  const groups = [...groupRequests(runs)].sort((a, b) =>
    a.runs[0].createdAt.localeCompare(b.runs[0].createdAt)
  );

  for (const group of groups) {
    const latest = group.latest;
    const spec = specForRequest(specs, group.runs, group.requestId);
    const snapshot = spec ? snapshotFromSpec(spec) : snapshotFromRun(latest);
    const phase = phaseForRun(latest);
    const matchedId = matchArticleId(latest, spec);
    let article = matchedId ? byId.get(matchedId) : undefined;

    if (!article) {
      article = newArticleFromRequest(latest, snapshot, spec);
      articles.push(article);
      byId.set(article.id, article);
    }

    if (!article.relatedRequestIds.includes(group.requestId)) {
      article.relatedRequestIds.push(group.requestId);
    }
    if (spec && !article.relatedSpecIds.includes(spec.id)) {
      article.relatedSpecIds.push(spec.id);
    }

    const alreadyPublished = publishedRequestIds(article).has(group.requestId);
    if (phase === "published" && !alreadyPublished) {
      applyPublishedChange(article, snapshot, {
        requestId: group.requestId,
        specId: spec?.id,
        publishedAt: latest.createdAt,
        note: `Published from request “${latest.title}”.`,
      });
    } else if (phase !== "published") {
      const change: KnowledgeChange = {
        requestId: group.requestId,
        specId: spec?.id,
        runId: latest.id,
        title: latest.title,
        phase,
        snapshot,
        updatedAt: spec?.updatedAt ?? latest.createdAt,
      };
      article.proposedChanges.push(change);
    }

    const publishedVersion = article.versions.find((item) => item.requestId === group.requestId)?.version;

    requestSpecs.push({
      requestId: group.requestId,
      runId: latest.id,
      specId: spec?.id,
      articleId: article.id,
      title: spec?.title ?? latest.title,
      area: article.area,
      phase: alreadyPublished || phase === "published" ? "published" : phase,
      snapshot,
      requester: latest.requester,
      createdAt: group.runs[0].createdAt,
      updatedAt: spec?.updatedAt ?? latest.createdAt,
      publishedVersion,
    });
  }

  for (const article of articles) {
    article.proposedChanges.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  requestSpecs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return {
    articles: articles.sort((a, b) => a.title.localeCompare(b.title)),
    requestSpecs,
    glossary: KNOWLEDGE_GLOSSARY,
  };
}

export function findKnowledgeArticle(
  catalog: KnowledgeCatalog,
  id: string
): KnowledgeArticle | undefined {
  return catalog.articles.find((article) => article.id === id);
}

export function findRequestSpec(
  catalog: KnowledgeCatalog,
  requestId: string
): KnowledgeRequestSpec | undefined {
  return catalog.requestSpecs.find((item) => item.requestId === requestId);
}

export function searchKnowledge(
  catalog: KnowledgeCatalog,
  query: string
): { articles: KnowledgeArticle[]; requestSpecs: KnowledgeRequestSpec[] } {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return { articles: catalog.articles, requestSpecs: catalog.requestSpecs };
  }

  const matches = (value: string) => value.toLowerCase().includes(needle);

  return {
    articles: catalog.articles.filter(
      (article) =>
        matches(article.title) ||
        matches(article.summary) ||
        matches(article.howItWorks) ||
        matches(knowledgeAreaLabel[article.area]) ||
        article.snapshot.scope.some(matches) ||
        article.snapshot.acceptanceCriteria.some(
          (ac) => matches(ac.given) || matches(ac.when) || matches(ac.then)
        )
    ),
    requestSpecs: catalog.requestSpecs.filter(
      (item) =>
        matches(item.title) ||
        matches(item.snapshot.summary) ||
        matches(item.requester.name) ||
        matches(knowledgeAreaLabel[item.area])
    ),
  };
}

export function knowledgeSummary(catalog: KnowledgeCatalog) {
  return {
    current: catalog.articles.filter((article) => article.status === "current").length,
    proposed: catalog.requestSpecs.filter((item) => item.phase === "proposed").length,
    drafts: catalog.requestSpecs.filter((item) => item.phase === "draft").length,
    publishedFromRequests: catalog.requestSpecs.filter((item) => item.phase === "published").length,
    versions: catalog.articles.reduce((sum, article) => sum + article.versions.length, 0),
  };
}

export function currentBehaviorFromArticle(article: KnowledgeArticle): string {
  return article.snapshot.howItWorks || article.summary;
}

export function intakeFieldsFromArticle(article: KnowledgeArticle): {
  whatUserSees: string;
  screenArea: string;
} {
  return {
    whatUserSees: currentBehaviorFromArticle(article),
    screenArea: article.snapshot.scope[0] ?? article.title,
  };
}

export function applyArticleContext(spec: Spec, article: KnowledgeArticle): Spec {
  return {
    ...spec,
    basedOnArticleId: article.id,
    title:
      spec.title && spec.title !== "Untitled draft" ? spec.title : `Change ${article.title}`,
    scope: unique([...article.snapshot.scope, ...spec.scope]),
    nonGoals: unique([
      ...article.snapshot.nonGoals,
      ...spec.nonGoals,
      `Do not change FormFlow behavior outside “${article.title}”.`,
    ]),
    contextFiles: unique([...article.snapshot.contextFiles, ...spec.contextFiles]),
  };
}

export function changeSpecFromArticle(
  article: KnowledgeArticle,
  plugin: string,
  specId = "spec-draft"
): Spec {
  const now = new Date().toISOString();
  return applyArticleContext(
    {
      id: specId,
      title: `Change ${article.title}`,
      plugin,
      status: "draft",
      intent: "",
      scope: [],
      nonGoals: [],
      contextFiles: [],
      acceptanceCriteria: [],
      testCases: [],
      openQuestions: [
        {
          id: `${specId}-oq-1`,
          question: `What should people notice after “${article.title}” changes?`,
          assumption:
            "Keep every current behavior on this living spec unless a new acceptance criterion replaces it.",
          resolved: false,
        },
      ],
      runIds: [],
      basedOnArticleId: article.id,
      createdAt: now,
      updatedAt: now,
    },
    article
  );
}

export function specFieldsFromArticle(
  article: KnowledgeArticle,
  spec?: Spec
): {
  whatUserSees: string;
  whatTheyExpect: string;
  scenario: string;
  screenArea: string;
  urgency: "medium";
} {
  const fields = intakeFieldsFromArticle(article);
  return {
    whatUserSees: fields.whatUserSees,
    whatTheyExpect: spec?.intent || "",
    scenario: spec?.scope[0] ?? "",
    screenArea: fields.screenArea,
    urgency: "medium",
  };
}
