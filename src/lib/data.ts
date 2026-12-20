import {
  APP_VERSIONS,
  INCIDENTS,
  METRICS,
  PLUGIN,
  PROMPT_CONFIGS,
  RULES,
  RUNS,
  SPECS,
} from "./mock-data";
import {
  AUDIT_EVENTS,
  COST_POLICY,
  DORA,
  EVAL_CASES,
  FACTORY_SECURITY,
  FACTORY_USERS,
  FEEDBACK_INSIGHTS,
  INTAKE_ITEMS,
  NOTIFICATIONS,
  PACK_ROLLOUTS,
  PLUGIN_CATALOG,
  RELEASES,
} from "./ops-data";
import { buildRunOps } from "./ops";
import type {
  AuditEvent,
  CostPolicy,
  DoraMetrics,
  EvalCase,
  FactorySecurity,
  FactoryUser,
  FeedbackInsight,
  IntakeItem,
  NotificationItem,
  PackRollout,
  PluginCatalogItem,
  ReleaseItem,
  RunOps,
} from "./ops-types";
import {
  groupRequests,
  latestRun,
  requestIdFor,
  runsForRequest,
} from "./requests";
import { shiftDates } from "./clock";
import { buildKnowledge, findKnowledgeArticle, findRequestSpec } from "./knowledge";
import { hydrateRuns, hydrateSpecs } from "./hydrate";
import { applyWorkflowStatus, remapClarifyingRun } from "./workflow";
import { buildTrace, buildTraces, findTrace } from "./trace";
import type {
  Incident,
  KnowledgeArticle,
  KnowledgeCatalog,
  KnowledgeRequestSpec,
  Metrics,
  Plugin,
  PromptConfig,
  PromptStage,
  Rule,
  Run,
  Spec,
  Trace,
} from "./types";

export {
  groupRequests,
  latestRun,
  requestIdFor,
  runsForRequest,
} from "./requests";
export type { RequestGroup } from "./requests";

/** Swap these for API calls later without touching components. */

export function getPlugin(): Plugin {
  return PLUGIN;
}

const HYDRATED_SPECS_SEED = hydrateSpecs(SPECS);
const HYDRATED_RUNS = hydrateRuns(RUNS, HYDRATED_SPECS_SEED).map(remapClarifyingRun);
const HYDRATED_SPECS = HYDRATED_SPECS_SEED.map((spec) => applyWorkflowStatus(spec, HYDRATED_RUNS));

export function getRuns(): Run[] {
  return HYDRATED_RUNS;
}

export function getRun(id: string): Run | undefined {
  return HYDRATED_RUNS.find((run) => run.id === id);
}

export function getSpecs(): Spec[] {
  return HYDRATED_SPECS;
}

export function getSpec(id: string): Spec | undefined {
  return HYDRATED_SPECS.find((spec) => spec.id === id);
}

export function getSpecForRun(runId: string): Spec | undefined {
  const run = getRun(runId);
  if (run?.specId) return getSpec(run.specId);
  return HYDRATED_SPECS.find((spec) => spec.runIds.includes(runId));
}

export function getRunForSpec(specId: string): Run | undefined {
  const spec = getSpec(specId);
  const linked = spec
    ? spec.runIds
        .map((runId) => getRun(runId))
        .filter((run): run is Run => Boolean(run))
    : [];
  if (linked.length > 0) return latestRun(linked);
  return latestRun(HYDRATED_RUNS.filter((run) => run.specId === specId));
}

export function getRunsForRequest(requestId: string): Run[] {
  return runsForRequest(HYDRATED_RUNS, requestId);
}

export function getRequestGroups() {
  return groupRequests(HYDRATED_RUNS);
}

export function getRequestIdForRun(runId: string): string | undefined {
  const run = getRun(runId);
  return run ? requestIdFor(run) : undefined;
}

export function getRules(): Rule[] {
  return shiftDates(RULES);
}

export function getRule(id: string): Rule | undefined {
  return RULES.find((rule) => rule.id === id);
}

export function getIncidents(): Incident[] {
  return shiftDates(INCIDENTS);
}

export function getPromptConfigs(): PromptConfig[] {
  return shiftDates(PROMPT_CONFIGS);
}

export function getPromptConfig(stage: PromptStage): PromptConfig | undefined {
  return PROMPT_CONFIGS.find((config) => config.stage === stage);
}

export function getMetrics(): Metrics {
  return METRICS;
}

export function getAppVersions() {
  return APP_VERSIONS;
}

export function getTraces(): Trace[] {
  return buildTraces(HYDRATED_RUNS);
}

export function getTrace(id: string): Trace | undefined {
  return findTrace(getTraces(), id);
}

export function getTraceForRun(runId: string): Trace | undefined {
  const run = getRun(runId);
  if (!run) return undefined;
  return buildTrace(run, { siblingRuns: runsForRequest(HYDRATED_RUNS, requestIdFor(run)) });
}

export function getKnowledge(): KnowledgeCatalog {
  return buildKnowledge(HYDRATED_RUNS, HYDRATED_SPECS);
}

export function getKnowledgeArticle(id: string): KnowledgeArticle | undefined {
  return findKnowledgeArticle(getKnowledge(), id);
}

export function getKnowledgeForRequest(requestId: string): KnowledgeRequestSpec | undefined {
  return findRequestSpec(getKnowledge(), requestId);
}

export function getFactoryUsers(): FactoryUser[] {
  return shiftDates(FACTORY_USERS);
}

export function getNotifications(): NotificationItem[] {
  return shiftDates(NOTIFICATIONS);
}

export function getAuditEvents(): AuditEvent[] {
  return shiftDates(AUDIT_EVENTS);
}

export function getIntakeItems(): IntakeItem[] {
  return shiftDates(INTAKE_ITEMS);
}

export function getEvalCases(): EvalCase[] {
  return EVAL_CASES;
}

export function getFeedbackInsights(): FeedbackInsight[] {
  return FEEDBACK_INSIGHTS;
}

export function getReleases(): ReleaseItem[] {
  return shiftDates(RELEASES);
}

export function getDoraMetrics(): DoraMetrics {
  return DORA;
}

export function getPackRollouts(): PackRollout[] {
  return PACK_ROLLOUTS;
}

export function getPluginCatalog(): PluginCatalogItem[] {
  return PLUGIN_CATALOG;
}

export function getFactorySecurity(): FactorySecurity {
  return FACTORY_SECURITY;
}

export function getCostPolicy(): CostPolicy {
  return COST_POLICY;
}

export function getRunOps(runId: string): RunOps | undefined {
  const run = getRun(runId);
  if (!run) return undefined;
  return buildRunOps(run, runsForRequest(HYDRATED_RUNS, requestIdFor(run)), HYDRATED_RUNS);
}

export function getRulesPackSummary() {
  const caught = INCIDENTS.filter((i) => i.caughtByRuleIds.length > 0).length;
  const total = INCIDENTS.length;
  const uncaught = INCIDENTS.filter((i) => i.caughtByRuleIds.length === 0);
  return {
    version: APP_VERSIONS.rules,
    caught,
    total,
    rate: total === 0 ? 0 : caught / total,
    uncaught,
  };
}
