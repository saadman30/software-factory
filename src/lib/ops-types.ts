import type { RequesterRole } from "./types";

export type FactoryPermission =
  | "create_request"
  | "answer_clarify"
  | "approve_plan"
  | "review"
  | "merge"
  | "merge_high_risk"
  | "assign"
  | "operate_queue"
  | "edit_rules"
  | "edit_instructions"
  | "promote_pack"
  | "run_evals"
  | "release"
  | "rollback"
  | "kill_switch"
  | "view_audit"
  | "edit_spec"
  | "approve_spec"
  | "request_factory_run"
  | "publish_knowledge";

export type FactoryUser = {
  id: string;
  name: string;
  role: RequesterRole;
  title: string;
  permissions: FactoryPermission[];
  lastActiveAt?: string;
};

export type RiskLevel = "low" | "medium" | "high";

export type ExtraCheckName =
  | "Browser e2e"
  | "Visual regression"
  | "Accessibility"
  | "WP/PHP matrix"
  | "Performance"
  | "Secret scan"
  | "Dependency CVEs";

export type ExtraCheck = {
  name: ExtraCheckName;
  status: "pass" | "fail" | "skipped" | "pending";
  detail: string;
};

export type ReviewComment = {
  id: string;
  runId: string;
  author: string;
  file?: string;
  line?: number;
  text: string;
  createdAt: string;
};

export type RunOps = {
  runId: string;
  owner: string;
  watchers: string[];
  requiredReviewer: string;
  risk: RiskLevel;
  duplicateOf?: { runId: string; title: string; reason: string };
  source: "console" | "ticket" | "email" | "github";
  slaHours: number;
  extraChecks: ExtraCheck[];
  previewUrl: string;
  previewLabel: string;
  contextFiles: string[];
  priorRuns: { runId: string; title: string; lesson: string }[];
  relatedIncidents: { id: string; title: string }[];
  areaOwner: string;
  tokenBudget: number;
  tokensUsed: number;
  spendCapUsd: number;
  modelRoute: string;
  autonomy: "ask_plan" | "ask_merge" | "supervised";
  agentId: string;
  sandbox: string;
  decisionRequired: boolean;
  decisionMade?: string;
};

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  href: string;
  createdAt: string;
  kind: "clarify" | "plan" | "review" | "decision" | "release" | "eval" | "security";
  unread: boolean;
  audience?: string[];
};

export type AuditEvent = {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
};

export type IntakeItem = {
  id: string;
  channel: "ticket" | "email" | "github";
  title: string;
  from: string;
  receivedAt: string;
  summary: string;
  suggestedDuplicateRunId?: string;
};

export type EvalCase = {
  id: string;
  title: string;
  requestId: string;
  baseline: "pass" | "fail";
  candidate: "pass" | "fail" | "pending";
  passAt3: number;
  notes: string;
  livingSpecId?: string;
  livingSpecVersion?: string;
  changeSpecId?: string;
  changeSpecVersion?: string;
};

export type FeedbackInsight = {
  id: string;
  runId: string;
  note: string;
  suggestedTarget: "instruction" | "rule" | "knowledge";
  suggestion: string;
  status: "open" | "applied";
};

export type ReleaseItem = {
  id: string;
  runId: string;
  title: string;
  version: string;
  staging: "pending" | "live" | "failed";
  wpOrg: "pending" | "submitted" | "published" | "held";
  health: "healthy" | "watch" | "rolled_back";
  mergedAt: string;
  livingSpecBaseline?: { articleId: string; version: string }[];
};

export type DoraMetrics = {
  leadTimeHours: number;
  deployFrequencyPerWeek: number;
  changeFailRate: number;
  recoveryHours: number;
  reworkRate: number;
};

export type PackRollout = {
  pack: "instructions" | "rules";
  current: string;
  candidate: string;
  mode: "current" | "shadow" | "canary";
  canaryShare: number;
  evalPassRate: number;
};

export type PluginCatalogItem = {
  id: string;
  name: string;
  status: "live" | "onboarding" | "planned";
  summary: string;
};

export type FactorySecurity = {
  agentIdentity: string;
  sandboxPolicy: string;
  egress: string;
  secrets: string;
  injectionDefense: string;
  toolScope: string[];
};

export type CostPolicy = {
  requestCapUsd: number;
  weeklyBudgetUsd: number;
  weeklySpendUsd: number;
  fallbackModel: string;
  highRiskModel: string;
};
