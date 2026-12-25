import { shiftDates } from "./clock";
import {
  KNOWLEDGE_ARTICLES,
  KNOWLEDGE_GLOSSARY,
  KNOWLEDGE_REQUEST_MAP,
  KNOWLEDGE_SPEC_MAP,
  MAILFLOW_ARTICLES,
} from "./knowledge-catalog";
import { groupRequests, requestIdFor } from "./requests";
import { applyDriftResolutions, scanSpecDrift } from "./spec-drift";
import type {
  KnowledgeArea,
  KnowledgeArticle,
  KnowledgeCatalog,
  KnowledgeChange,
  KnowledgeCriterion,
  KnowledgeDriftFinding,
  KnowledgeRequestPhase,
  KnowledgeRequestSpec,
  KnowledgeSnapshot,
  KnowledgeTestCase,
  KnowledgeVersion,
  ProductBaseline,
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
  draft: "Draft",
  proposed: "Proposed change",
  published: "Published",
};

export type KnowledgeBuildOptions = {
  pluginId?: string;
  overlays?: KnowledgeOverlay;
};

export type KnowledgeOverlay = {
  confirmedAt?: Record<string, string>;
  extraDecisions?: Record<string, KnowledgeSnapshot["decisions"]>;
  driftResolutions?: Record<string, KnowledgeDriftFinding["status"]>;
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
    reviewers: [...article.reviewers],
  };
}

function cloneSnapshot(snapshot: KnowledgeSnapshot): KnowledgeSnapshot {
  return {
    ...snapshot,
    scope: [...snapshot.scope],
    nonGoals: [...snapshot.nonGoals],
    acceptanceCriteria: snapshot.acceptanceCriteria.map((item) => ({
      ...item,
      testCaseIds: [...(item.testCaseIds ?? [])],
    })),
    testCases: snapshot.testCases.map((item) => ({
      ...item,
      criterionIds: item.criterionIds ? [...item.criterionIds] : undefined,
    })),
    contextFiles: [...snapshot.contextFiles],
    decisions: snapshot.decisions.map((item) => ({ ...item })),
  };
}

export function bumpVersion(version: string): string {
  const match = version.match(/^(\d+)\.(\d+)$/);
  if (!match) return "1.1";
  return `${match[1]}.${Number(match[2]) + 1}`;
}

function knowledgeTestsFromSpec(spec: Spec): KnowledgeTestCase[] {
  return spec.testCases.map((test) => ({
    id: test.id,
    title: test.title,
    expectedResult: test.expectedResult,
    level: test.level,
    lastResult: test.lastResult,
    file: test.file,
    commitSha: test.commitSha ?? spec.commitSha,
    criterionIds: spec.acceptanceCriteria
      .filter((ac) => ac.testCaseIds.includes(test.id))
      .map((ac) => ac.id),
  }));
}

export function snapshotFromSpec(spec: Spec): KnowledgeSnapshot {
  return {
    title: spec.title,
    summary: spec.resultingSummary || spec.intent,
    howItWorks: spec.resultingHowItWorks || spec.intent,
    scope: [...spec.scope],
    nonGoals: [...spec.nonGoals],
    acceptanceCriteria: spec.acceptanceCriteria.map((ac) => ({
      id: ac.id,
      given: ac.given,
      when: ac.when,
      then: ac.then,
      category: ac.category,
      priority: ac.priority,
      testCaseIds: [...ac.testCaseIds],
    })),
    testCases: knowledgeTestsFromSpec(spec),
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
      testCaseIds: [],
    }));

  if (criteria.length === 0 && run.specFields.whatTheyExpect) {
    criteria.push({
      id: `${run.id}-ac-1`,
      given: run.specFields.whatUserSees || "The current FormFlow behavior",
      when: run.specFields.scenario || "Someone uses the affected screen",
      then: run.specFields.whatTheyExpect,
      category: "happy_path",
      priority: "must",
      testCaseIds: [],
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
      const result = test.lastResult ? ` [${test.lastResult}]` : "";
      const file = test.file ? ` (${test.file})` : "";
      lines.push(`- ${test.title}: ${test.expectedResult}${result}${file}`);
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

export function suggestArticleIdFromText(text: string): string | undefined {
  const haystack = text.toLowerCase();
  for (const hint of AREA_KEYWORDS) {
    if (hint.words.some((word) => haystack.includes(word))) return hint.articleId;
  }
  return undefined;
}

export function suggestArticleId(run: Run, spec?: Spec): string | undefined {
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

export function matchArticleId(run: Run, spec?: Spec): string | undefined {
  if (spec?.newCapability) return undefined;
  if (spec?.basedOnArticleId) return spec.basedOnArticleId;
  if (run.basedOnArticleId) return run.basedOnArticleId;
  return suggestArticleId(run, spec);
}

function phaseForRun(run: Run): KnowledgeRequestPhase {
  if (run.status === "merged") return "published";
  if (run.status === "draft") return "draft";
  return "proposed";
}

function publishedRequestIds(article: KnowledgeArticle): Set<string> {
  return new Set(
    article.versions.flatMap((version) => [version.requestId, version.specId]).filter((id): id is string => Boolean(id))
  );
}

function unique(items: string[]): string[] {
  return [...new Set(items.filter(Boolean))];
}

function mergeById<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const map = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) map.set(item.id, item);
  return [...map.values()];
}

export function applyLivingDelta(
  current: KnowledgeSnapshot,
  change: KnowledgeSnapshot,
  spec?: Spec
): KnowledgeSnapshot {
  const removed = new Set(spec?.supersededCriterionIds ?? []);
  const keptCriteria = current.acceptanceCriteria.filter((item) => !removed.has(item.id));
  const nextCriteria = mergeById(keptCriteria, change.acceptanceCriteria).filter(
    (item) => !removed.has(item.id)
  );
  const keptTestIds = new Set(nextCriteria.flatMap((item) => item.testCaseIds));
  const nextTests = mergeById(
    current.testCases.filter((test) =>
      (test.criterionIds ?? []).some((id) => !removed.has(id)) || keptTestIds.has(test.id)
    ),
    change.testCases
  ).filter((test) => {
    const ids = test.criterionIds ?? [];
    return ids.length === 0 || ids.some((id) => nextCriteria.some((ac) => ac.id === id));
  });

  return {
    title: current.title,
    summary: spec?.resultingSummary || change.summary || current.summary,
    howItWorks: spec?.resultingHowItWorks || change.howItWorks || current.howItWorks,
    scope: unique([...current.scope, ...change.scope]),
    nonGoals: unique([...current.nonGoals, ...change.nonGoals]),
    acceptanceCriteria: nextCriteria,
    testCases: nextTests,
    contextFiles: unique([...current.contextFiles, ...change.contextFiles]),
    decisions: mergeById(current.decisions, change.decisions),
  };
}

export function previewPublish(
  article: KnowledgeArticle,
  spec: Spec
): { current: KnowledgeSnapshot; next: KnowledgeSnapshot; overlaps: string[] } {
  const change = snapshotFromSpec(spec);
  const next = applyLivingDelta(article.snapshot, change, spec);
  const currentIds = new Set(article.snapshot.acceptanceCriteria.map((item) => item.id));
  const overlaps = spec.acceptanceCriteria
    .filter((item) => currentIds.has(item.id) || (spec.supersededCriterionIds ?? []).includes(item.id))
    .map((item) => item.id);
  const siblingOverlap = article.proposedChanges.flatMap((item) =>
    item.snapshot.acceptanceCriteria
      .filter((ac) => spec.acceptanceCriteria.some((other) => other.then === ac.then && item.specId !== spec.id))
      .map((ac) => ac.id)
  );
  return { current: article.snapshot, next, overlaps: unique([...overlaps, ...siblingOverlap]) };
}

function applyPublishedChange(
  article: KnowledgeArticle,
  change: KnowledgeSnapshot,
  spec: Spec | undefined,
  meta: { requestId: string; specId?: string; publishedAt: string; note: string }
): void {
  const nextVersion = bumpVersion(article.currentVersion);
  const nextSnapshot = applyLivingDelta(article.snapshot, change, spec);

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
  article.lastConfirmedAt = meta.publishedAt;
}

function newArticleFromRequest(
  run: Run,
  snapshot: KnowledgeSnapshot,
  spec?: Spec
): KnowledgeArticle {
  const requestId = requestIdFor(run);
  return {
    id: `kb-req-${requestId}`,
    pluginId: "formflow",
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
    owner: run.requester.name,
    reviewers: ["Riley CTO"],
    lastConfirmedAt: run.createdAt,
    updatedAt: spec?.updatedAt ?? run.createdAt,
  };
}

function seedArticles(pluginId: string): KnowledgeArticle[] {
  const source = pluginId === "mailflow" ? MAILFLOW_ARTICLES : pluginId === "formflow" ? KNOWLEDGE_ARTICLES : [];
  return shiftDates(source.map(cloneArticle));
}

export function productBaseline(articles: KnowledgeArticle[], pluginId: string, releaseVersion: string): ProductBaseline {
  return {
    pluginId,
    releaseVersion,
    livingSpecVersions: articles
      .filter((article) => article.status === "current")
      .map((article) => ({ articleId: article.id, version: article.currentVersion })),
  };
}

export function buildKnowledge(
  runs: Run[],
  specs: Spec[],
  options: KnowledgeBuildOptions = {}
): KnowledgeCatalog {
  const pluginId = options.pluginId ?? "formflow";
  const articles = seedArticles(pluginId);
  const byId = new Map(articles.map((article) => [article.id, article]));
  const requestSpecs: KnowledgeRequestSpec[] = [];
  const pluginRuns = runs.filter((run) =>
    pluginId === "formflow" ? run.plugin === "FormFlow" || !run.plugin : run.plugin.toLowerCase().includes(pluginId)
  );

  const groups = [...groupRequests(pluginId === "formflow" ? runs : pluginRuns)].sort((a, b) =>
    a.runs[0].createdAt.localeCompare(b.runs[0].createdAt)
  );

  if (pluginId === "formflow") {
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

      const publishedIds = publishedRequestIds(article);
      const alreadyPublished =
        publishedIds.has(group.requestId) ||
        Boolean(spec?.id && publishedIds.has(spec.id)) ||
        publishedIds.has(latest.id);
      if (phase === "published" && !alreadyPublished) {
        applyPublishedChange(article, snapshot, spec, {
          requestId: group.requestId,
          specId: spec?.id,
          publishedAt: latest.createdAt,
          note: `Published from requirement “${latest.title}”.`,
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

      const publishedVersion = article.versions.find(
        (item) =>
          item.requestId === group.requestId ||
          item.specId === spec?.id ||
          item.requestId === latest.id ||
          item.requestId === latest.requestId
      )?.version;

      requestSpecs.push({
        requestId: group.requestId,
        runId: latest.id,
        specId: spec?.id,
        specVersion: spec?.version,
        articleId: article.id,
        basedOnArticleVersion: spec?.basedOnArticleVersion ?? latest.basedOnArticleVersion,
        title: spec?.title ?? latest.title,
        area: article.area,
        phase: alreadyPublished || phase === "published" ? "published" : phase,
        snapshot,
        requester: latest.requester,
        createdAt: group.runs[0].createdAt,
        updatedAt: spec?.updatedAt ?? latest.createdAt,
        publishedVersion,
        livingMatchConfirmed: spec?.livingMatchConfirmed ?? latest.livingMatchConfirmed ?? Boolean(matchedId),
      });
    }

    const linkedSpecIds = new Set(requestSpecs.map((item) => item.specId).filter(Boolean));
    for (const spec of specs) {
      if (linkedSpecIds.has(spec.id) || !spec.basedOnArticleId) continue;
      const article = byId.get(spec.basedOnArticleId);
      if (!article) continue;
      const snapshot = snapshotFromSpec(spec);
      const phase = spec.status === "draft" || spec.status === "awaiting_approval" || spec.status === "closed" ? "draft" : "proposed";
      if (!article.relatedSpecIds.includes(spec.id)) article.relatedSpecIds.push(spec.id);
      article.proposedChanges.push({
        requestId: spec.id,
        specId: spec.id,
        runId: spec.id,
        title: spec.title,
        phase,
        snapshot,
        updatedAt: spec.updatedAt,
      });
      requestSpecs.push({
        requestId: spec.id,
        runId: spec.id,
        specId: spec.id,
        specVersion: spec.version,
        articleId: article.id,
        basedOnArticleVersion: spec.basedOnArticleVersion,
        title: spec.title,
        area: article.area,
        phase,
        snapshot,
        requester: { name: spec.authorName ?? "Unknown", role: "support" },
        createdAt: spec.createdAt,
        updatedAt: spec.updatedAt,
        livingMatchConfirmed: spec.livingMatchConfirmed,
      });
    }
  }

  for (const article of articles) {
    const overlayDecisions = options.overlays?.extraDecisions?.[article.id];
    if (overlayDecisions?.length) {
      article.snapshot = {
        ...article.snapshot,
        decisions: mergeById(article.snapshot.decisions, overlayDecisions),
      };
    }
    const confirmed = options.overlays?.confirmedAt?.[article.id];
    if (confirmed) article.lastConfirmedAt = confirmed;
    article.proposedChanges.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  requestSpecs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const openedAt = runs[0]?.createdAt ?? "2026-03-16T00:00:00Z";
  const driftFindings = applyDriftResolutions(
    scanSpecDrift(articles, pluginId === "formflow" ? runs : [], openedAt),
    options.overlays?.driftResolutions ?? {}
  );

  return {
    pluginId,
    articles: articles.sort((a, b) => a.title.localeCompare(b.title)),
    requestSpecs,
    glossary: pluginId === "formflow" ? KNOWLEDGE_GLOSSARY : [],
    driftFindings,
    baseline: productBaseline(articles, pluginId, pluginId === "formflow" ? "1.8.2" : "0.1"),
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
  return catalog.requestSpecs.find(
    (item) => item.requestId === requestId || item.specId === requestId || item.runId === requestId
  );
}

export function searchKnowledge(
  catalog: KnowledgeCatalog,
  query: string
): {
  articles: KnowledgeArticle[];
  requestSpecs: KnowledgeRequestSpec[];
  glossary: KnowledgeCatalog["glossary"];
} {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return {
      articles: catalog.articles,
      requestSpecs: catalog.requestSpecs,
      glossary: catalog.glossary,
    };
  }

  const matches = (value: string) => value.toLowerCase().includes(needle);

  return {
    articles: catalog.articles.filter(
      (article) =>
        matches(article.title) ||
        matches(article.summary) ||
        matches(article.howItWorks) ||
        matches(article.owner) ||
        matches(knowledgeAreaLabel[article.area]) ||
        article.snapshot.scope.some(matches) ||
        article.snapshot.acceptanceCriteria.some(
          (ac) => matches(ac.given) || matches(ac.when) || matches(ac.then)
        ) ||
        article.snapshot.testCases.some((test) => matches(test.title) || matches(test.expectedResult))
    ),
    requestSpecs: catalog.requestSpecs.filter(
      (item) =>
        matches(item.title) ||
        matches(item.snapshot.summary) ||
        matches(item.requester.name) ||
        matches(knowledgeAreaLabel[item.area]) ||
        item.snapshot.acceptanceCriteria.some(
          (ac) => matches(ac.given) || matches(ac.when) || matches(ac.then)
        )
    ),
    glossary: catalog.glossary.filter(
      (term) => matches(term.term) || matches(term.definition)
    ),
  };
}

export function knowledgeSummary(catalog: KnowledgeCatalog) {
  const proposed = catalog.requestSpecs.filter((item) => item.phase === "proposed").length;
  const drafts = catalog.requestSpecs.filter((item) => item.phase === "draft").length;
  return {
    current: catalog.articles.filter((article) => article.status === "current").length,
    proposed,
    drafts,
    unpublished: proposed + drafts,
    publishedFromRequests: catalog.requestSpecs.filter((item) => item.phase === "published").length,
    versions: catalog.articles.reduce((sum, article) => sum + article.versions.length, 0),
    openDrift: catalog.driftFindings.filter((item) => item.status === "open").length,
  };
}

export function groupRequestSpecsByArticle(
  requestSpecs: KnowledgeRequestSpec[],
  articles: KnowledgeArticle[]
): Array<{ articleId: string; title: string; specs: KnowledgeRequestSpec[] }> {
  const titles = new Map(articles.map((article) => [article.id, article.title]));
  const groups = new Map<string, KnowledgeRequestSpec[]>();
  for (const spec of requestSpecs) {
    const list = groups.get(spec.articleId) ?? [];
    list.push(spec);
    groups.set(spec.articleId, list);
  }
  return [...groups.entries()].map(([articleId, specs]) => ({
    articleId,
    title: titles.get(articleId) ?? specs[0]?.title ?? articleId,
    specs,
  }));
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
    basedOnArticleVersion: article.currentVersion,
    livingMatchConfirmed: true,
    title:
      spec.title && spec.title !== "Untitled draft" ? spec.title : `Change ${article.title}`,
    scope: unique([...article.snapshot.scope, ...spec.scope]),
    nonGoals: unique([
      ...article.snapshot.nonGoals,
      ...spec.nonGoals,
      `Do not change FormFlow behavior outside “${article.title}”.`,
    ]),
    contextFiles: unique([...article.snapshot.contextFiles, ...spec.contextFiles]),
    resultingSummary: spec.resultingSummary || article.summary,
    resultingHowItWorks: spec.resultingHowItWorks || article.snapshot.howItWorks,
  };
}

export function requirementFromArticle(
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
            "Keep every current behavior on this spec unless a new acceptance criterion replaces it.",
          resolved: false,
        },
      ],
      runIds: [],
      basedOnArticleId: article.id,
      basedOnArticleVersion: article.currentVersion,
      livingMatchConfirmed: true,
      version: "1",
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

export function livingSpecIsStale(article: KnowledgeArticle, nowIso: string): boolean {
  const confirmed = Date.parse(article.lastConfirmedAt);
  const now = Date.parse(nowIso);
  if (Number.isNaN(confirmed) || Number.isNaN(now)) return false;
  return now - confirmed > 1000 * 60 * 60 * 24 * 90;
}
