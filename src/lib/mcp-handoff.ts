import type { Run, Spec } from "./types";

/** Versioned, UI-only contract preview for a future local MCP server. */
export interface McpBuildHandoff {
  protocolVersion: "1.0";
  runId: string;
  requirement: {
    id: string;
    revision: string;
    title: string;
    intent: string;
    scope: string[];
    nonGoals: string[];
    contextFiles: string[];
  };
  spec: { id: string | null; version: string | null };
  plan: {
    summary: string;
    files: { path: string; action: string; rationale: string }[];
    tests: string[];
    risks: { description: string; mitigation: string }[];
  };
  acceptanceCriteria: string[];
  expectedChecks: string[];
  permissions: { checkout: "workspace"; merge: false; publish: false };
}

/** Payload shape planned for the MCP build-report tool. */
export interface McpBuildReport {
  protocolVersion: "1.0";
  runId: string;
  requirementRevision: string;
  commitSha: string;
  changedFiles: string[];
  checks: { name: string; status: "pass" | "fail" | "skipped"; summary?: string }[];
  blockers: string[];
}

export const MCP_HANDOFF_TOOLS = [
  { name: "factory_get_handoff", access: "read", purpose: "Fetch the approved, versioned requirement and plan." },
  { name: "factory_report_build", access: "write", purpose: "Attach commit, changed files, check results, and blockers." },
] as const;

export function buildMcpHandoff(run: Run, spec?: Spec): McpBuildHandoff {
  const plan = run.stages.find((stage) => stage.key === "plan")?.plan;
  return {
    protocolVersion: "1.0",
    runId: run.id,
    requirement: {
      id: spec?.id ?? run.specId ?? run.requestId ?? run.id,
      revision: spec?.approvedVersion ?? spec?.version ?? "1",
      title: spec?.title ?? run.title,
      intent: spec?.intent ?? run.spec,
      scope: spec?.scope ?? [],
      nonGoals: spec?.nonGoals ?? [],
      contextFiles: spec?.contextFiles ?? [],
    },
    spec: {
      id: spec?.basedOnArticleId ?? run.basedOnArticleId ?? null,
      version: run.governingSpecVersion ?? spec?.basedOnArticleVersion ?? run.basedOnArticleVersion ?? null,
    },
    plan: {
      summary: plan?.summary ?? "Approved plan summary is attached to this run.",
      files: (plan?.filesToTouch ?? []).map(({ path, action, rationale }) => ({ path, action, rationale })),
      tests: plan?.testsToAdd ?? [],
      risks: plan?.risks ?? [],
    },
    acceptanceCriteria: spec?.acceptanceCriteria.map(
      (criterion) => `Given ${criterion.given}, when ${criterion.when}, then ${criterion.then}`
    ) ?? [],
    expectedChecks: ["PHPCS", "PHPStan", "Plugin Check", "PHPUnit", "Boot test", "Security rules"],
    permissions: { checkout: "workspace", merge: false, publish: false },
  };
}
