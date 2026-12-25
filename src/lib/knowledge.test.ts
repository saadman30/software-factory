import { describe, expect, it } from "vitest";
import { getRuns, getSpecs } from "./data";
import {
  applyArticleContext,
  buildKnowledge,
  bumpVersion,
  requirementFromArticle,
  findKnowledgeArticle,
  findRequestSpec,
  intakeFieldsFromArticle,
  groupRequestSpecsByArticle,
  knowledgeSummary,
  matchArticleId,
  searchKnowledge,
  snapshotFromSpec,
  snapshotToMarkdown,
} from "./knowledge";
import type { Run } from "./types";

const catalog = buildKnowledge(getRuns(), getSpecs());

describe("knowledge catalog", () => {
  it("includes living FormFlow specs someone can learn from", () => {
    const current = catalog.articles.filter((article) => article.status === "current");
    expect(current.length).toBeGreaterThanOrEqual(10);
    expect(findKnowledgeArticle(catalog, "kb-confirmation-email")?.title).toBe(
      "Form confirmation email"
    );
    expect(findKnowledgeArticle(catalog, "kb-entries")?.currentVersion).toBe("1.2");
  });

  it("keeps version history for specs published from requests", () => {
    const entries = findKnowledgeArticle(catalog, "kb-entries");
    expect(entries?.versions.map((item) => item.version)).toEqual(["1.0", "1.1", "1.2"]);
    expect(entries?.versions[1]?.requestId).toBe("run-011");
    expect(entries?.versions[2]?.requestId).toBe("run-004");
    expect(entries?.snapshot.howItWorks).toMatch(/form name/i);
  });

  it("lists request specs separately from current product specs", () => {
    const confirmation = findRequestSpec(catalog, "run-001");
    expect(confirmation?.articleId).toBe("kb-confirmation-email");
    expect(confirmation?.phase).toBe("proposed");
    expect(confirmation?.specId).toBe("spec-001");

    const published = findRequestSpec(catalog, "run-004");
    expect(published?.phase).toBe("published");
    expect(published?.publishedVersion).toBe("1.2");

    const draft = findRequestSpec(catalog, "run-016");
    expect(draft?.phase).toBe("draft");

    const ready = findRequestSpec(catalog, "run-015");
    expect(ready?.phase).toBe("proposed");
  });

  it("attaches proposed request specs to the living article they would change", () => {
    const email = findKnowledgeArticle(catalog, "kb-confirmation-email");
    expect(email?.currentVersion).toBe("1.0");
    expect(email?.proposedChanges.some((change) => change.specId === "spec-001" || change.requestId === "run-001")).toBe(true);
    expect(email?.snapshot.howItWorks).not.toMatch(/Time zone: Europe\/Berlin/);
  });

  it("gives every living spec a regression contract", () => {
    const current = catalog.articles.filter((article) => article.status === "current");
    expect(current.every((article) => article.snapshot.testCases.length > 0)).toBe(true);
    expect(current.every((article) => article.snapshot.acceptanceCriteria.some((ac) => ac.category === "security"))).toBe(
      true
    );
    expect(current.every((article) => article.owner && article.lastConfirmedAt)).toBe(true);
    expect(current.every((article) => !/does not yet|proposed change|still in review/i.test(article.howItWorks))).toBe(
      true
    );
  });

  it("attaches a structured spec to every factory request", () => {
    const requestIds = new Set(getRuns().map((run) => run.requestId ?? run.id));
    expect(catalog.requestSpecs.length).toBe(requestIds.size);
    expect(catalog.requestSpecs.every((item) => Boolean(item.specId))).toBe(true);
  });

  it("summarizes and searches the catalog", () => {
    const summary = knowledgeSummary(catalog);
    expect(summary.current).toBeGreaterThan(0);
    expect(summary.unpublished).toBe(summary.proposed + summary.drafts);
    expect(summary.publishedFromRequests).toBeGreaterThanOrEqual(2);
    const grouped = groupRequestSpecsByArticle(
      catalog.requestSpecs.filter((item) => item.phase !== "published"),
      catalog.articles
    );
    expect(grouped.some((group) => group.title === "Entries table" && group.specs.length > 0)).toBe(true);

    const hits = searchKnowledge(catalog, "license");
    expect(hits.articles.some((article) => article.id === "kb-license")).toBe(true);
    expect(hits.requestSpecs.some((item) => item.specId === "spec-002" || item.runId === "run-002")).toBe(true);

    const glossaryHits = searchKnowledge(catalog, "nonce");
    expect(glossaryHits.glossary.some((term) => term.term === "Nonce")).toBe(true);
    expect(knowledgeSummary(catalog).drafts).toBeGreaterThan(0);
  });
});

describe("knowledge helpers", () => {
  it("bumps dotted versions", () => {
    expect(bumpVersion("1.0")).toBe("1.1");
    expect(bumpVersion("1.2")).toBe("1.3");
  });

  it("maps known specs and request text onto living articles", () => {
    const run = getRuns().find((item) => item.id === "run-001");
    const spec = getSpecs().find((item) => item.id === "spec-001");
    expect(run).toBeDefined();
    expect(matchArticleId(run!, spec)).toBe("kb-confirmation-email");
  });

  it("publishes a new living-spec version when a request is merged", () => {
    const runs = getRuns().map((run) =>
      run.id === "run-001" ? ({ ...run, status: "merged" } as Run) : run
    );
    const next = buildKnowledge(runs, getSpecs());
    const email = findKnowledgeArticle(next, "kb-confirmation-email");
    expect(email?.currentVersion).toBe("1.1");
    expect(email?.versions.at(-1)?.specId ?? email?.versions.at(-1)?.requestId).toBe("spec-001");
    expect(findRequestSpec(next, "run-001")?.phase).toBe("published");
    expect(email?.proposedChanges.some((change) => change.specId === "spec-001" || change.requestId === "run-001")).toBe(false);
    expect(email?.snapshot.howItWorks).toMatch(/site time zone/i);
    expect(email?.snapshot.howItWorks).not.toMatch(/After “/);
    expect(email?.snapshot.acceptanceCriteria.length).toBeLessThan(6);
    expect(email?.snapshot.testCases.length).toBeGreaterThan(0);
  });

  it("turns a spec into a readable snapshot", () => {
    const spec = getSpecs()[0];
    const snapshot = snapshotFromSpec(spec);
    expect(snapshot.title).toBe(spec.title);
    expect(snapshotToMarkdown(snapshot)).toContain(spec.resultingSummary ?? spec.intent);
  });
});

describe("changing a living spec", () => {
  it("seeds a new requirement from the current living spec", () => {
    const article = findKnowledgeArticle(catalog, "kb-multistep");
    expect(article).toBeDefined();
    const spec = requirementFromArticle(article!, "FormFlow");
    expect(spec.basedOnArticleId).toBe("kb-multistep");
    expect(spec.contextFiles).toEqual(article!.snapshot.contextFiles);
    expect(spec.scope).toEqual(article!.snapshot.scope);
    expect(spec.nonGoals.length).toBeGreaterThan(0);
    expect(spec.openQuestions[0]?.resolved).toBe(false);
    expect(intakeFieldsFromArticle(article!).whatUserSees).toBe(article!.snapshot.howItWorks);
  });

  it("links a new request to the living spec it was written from", () => {
    const article = findKnowledgeArticle(catalog, "kb-multistep")!;
    const spec = {
      ...requirementFromArticle(article, "FormFlow", "spec-change-1"),
      intent: "Show the remaining step count on the last page.",
      runIds: ["run-change-1"],
    };
    const run = {
      ...getRuns()[0],
      id: "run-change-1",
      requestId: "run-change-1",
      title: spec.title,
      spec: spec.intent,
      specId: spec.id,
      basedOnArticleId: article.id,
      status: "draft" as const,
      specFields: {
        whatUserSees: article.snapshot.howItWorks,
        whatTheyExpect: spec.intent,
        scenario: "",
        screenArea: article.title,
        urgency: "medium" as const,
      },
    };
    expect(matchArticleId(run, spec)).toBe("kb-multistep");

    const next = buildKnowledge([...getRuns(), run], [...getSpecs(), spec]);
    expect(findRequestSpec(next, "run-change-1")?.articleId).toBe("kb-multistep");
    expect(
      findKnowledgeArticle(next, "kb-multistep")?.proposedChanges.some(
        (change) => change.specId === "spec-change-1" || change.requestId === "run-change-1"
      )
    ).toBe(true);
  });

  it("keeps living-spec context when a described change is attached", () => {
    const article = findKnowledgeArticle(catalog, "kb-uploads")!;
    const spec = applyArticleContext(
      {
        ...getSpecs()[0],
        id: "spec-attached",
        basedOnArticleId: undefined,
        contextFiles: [],
        nonGoals: [],
        scope: [],
      },
      article
    );
    expect(spec.basedOnArticleId).toBe("kb-uploads");
    expect(spec.contextFiles).toEqual(article.snapshot.contextFiles);
  });
});
