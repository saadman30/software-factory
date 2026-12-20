import { formflowFileExists } from "./formflow-files";
import type {
  KnowledgeArticle,
  KnowledgeCatalog,
  KnowledgeDriftFinding,
  Run,
} from "./types";

export function scanSpecDrift(
  articles: KnowledgeArticle[],
  runs: Run[],
  openedAt: string
): KnowledgeDriftFinding[] {
  const findings: KnowledgeDriftFinding[] = [];

  for (const article of articles) {
    for (const file of article.snapshot.contextFiles) {
      if (!formflowFileExists(file)) {
        findings.push({
          id: `${article.id}-missing-${file}`,
          articleId: article.id,
          kind: "missing_file",
          status: "open",
          detail: `${article.title} names ${file}, which is not in the FormFlow file list.`,
          openedAt,
        });
      }
    }

    for (const criterion of article.snapshot.acceptanceCriteria) {
      const linked = criterion.testCaseIds
        .map((id) => article.snapshot.testCases.find((test) => test.id === id))
        .filter(Boolean);
      if (linked.length === 0) {
        findings.push({
          id: `${article.id}-untested-${criterion.id}`,
          articleId: article.id,
          kind: "untested_criterion",
          status: "open",
          detail: `${article.title} criterion ${criterion.id} has no regression test.`,
          openedAt,
        });
      }
    }

    for (const test of article.snapshot.testCases) {
      if (test.lastResult === "fail") {
        findings.push({
          id: `${article.id}-fail-${test.id}`,
          articleId: article.id,
          kind: "failing_test",
          status: "open",
          detail: `${article.title} regression ${test.title} failed.`,
          openedAt,
        });
      }
    }
  }

  for (const run of runs) {
    if (run.status !== "merged" || !run.basedOnArticleId) continue;
    const diffs = run.stages.find((stage) => stage.key === "generate")?.diffs ?? [];
    const article = articles.find((item) => item.id === run.basedOnArticleId);
    if (!article || diffs.length === 0) continue;
    const allowed = new Set(article.snapshot.contextFiles);
    for (const diff of diffs) {
      if (!allowed.has(diff.path) && !diff.path.startsWith("tests/")) {
        findings.push({
          id: `${run.id}-scope-${diff.path}`,
          articleId: article.id,
          kind: "out_of_scope_diff",
          status: "open",
          detail: `Merged ${run.id} changed ${diff.path}, which is outside ${article.title} context files.`,
          openedAt,
        });
      }
    }
  }

  return findings;
}

export function applyDriftResolutions(
  findings: KnowledgeDriftFinding[],
  resolutions: Record<string, KnowledgeDriftFinding["status"]>
): KnowledgeDriftFinding[] {
  return findings.map((finding) =>
    resolutions[finding.id] ? { ...finding, status: resolutions[finding.id]! } : finding
  );
}

export function openDriftFindings(catalog: KnowledgeCatalog): KnowledgeDriftFinding[] {
  return catalog.driftFindings.filter((finding) => finding.status === "open");
}
