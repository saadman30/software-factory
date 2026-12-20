export type RequesterRole = "support" | "pm" | "cto" | "dev";

export type RunStatus =
  | "draft"
  | "ready"
  | "clarifying"
  | "planning"
  | "awaiting_plan"
  | "generating"
  | "verifying"
  | "passed"
  | "failed"
  | "needs_human"
  | "paused"
  | "cancelled"
  | "merged";

export type StageKey =
  | "intake"
  | "clarify"
  | "plan"
  | "generate"
  | "verify"
  | "present";

export type StageStatus = "done" | "running" | "failed" | "pending" | "skipped";

export type CheckName =
  | "PHPCS"
  | "PHPStan"
  | "Plugin Check"
  | "PHPUnit"
  | "Boot test"
  | "Security rules";

export type CheckStatus = "pass" | "fail" | "skipped";

export type FindingSeverity = "error" | "warning" | "info";

export type RuleCategory =
  | "security"
  | "coding-standard"
  | "architecture"
  | "testing"
  | "wordpress-org";

export type RuleSource =
  | "incident"
  | "wordpress-org rejection"
  | "baseline"
  | "team convention";

export type RuleStatus = "active" | "draft" | "disabled";

export type IncidentSource =
  | "external security report"
  | "wp.org rejection"
  | "production bug";

export type PromptStage = "clarifier" | "planner" | "generator" | "repair";

export type FailureCause =
  | "spec quality"
  | "codebase context"
  | "missing rule"
  | "model error";

export interface Requester {
  name: string;
  role: RequesterRole;
}

export interface Finding {
  file: string;
  line: number;
  rule: string;
  message: string;
  severity: FindingSeverity;
  resolvedInAttempt?: number;
}

export interface Check {
  name: CheckName;
  status: CheckStatus;
  findings: Finding[];
}

export interface CheckResult {
  attempt: number;
  checks: Check[];
}

export interface ClarifyMessage {
  author: "ai" | "requester";
  text: string;
  timestamp: string;
}

export interface AcceptanceCriterion {
  id: string;
  text: string;
  confirmed: boolean;
}

export interface PlanFile {
  path: string;
  action: "create" | "modify" | "delete";
  rationale: string;
}

export interface PlanRisk {
  description: string;
  mitigation: string;
}

export interface PlanDetails {
  filesToTouch: PlanFile[];
  testsToAdd: string[];
  risks: PlanRisk[];
  summary: string;
}

export interface DiffFile {
  path: string;
  language: string;
  original: string;
  modified: string;
}

export interface PresentDetails {
  prTitle: string;
  prDescription: string;
  verificationReport: string;
  checklist: { label: string; checked: boolean }[];
  banner: "PASS" | "FAIL" | "NEEDS HUMAN";
}

export interface Stage {
  key: StageKey;
  status: StageStatus;
  startedAt: string | null;
  durationSec: number | null;
  input: string;
  output: string;
  logs: string[];
  clarifyThread?: ClarifyMessage[];
  acceptanceCriteria?: AcceptanceCriterion[];
  plan?: PlanDetails;
  diffs?: DiffFile[];
  verifyAttempts?: CheckResult[];
  present?: PresentDetails;
}

export interface SpecFields {
  whatUserSees: string;
  whatTheyExpect: string;
  scenario: string;
  screenArea: string;
  urgency: "low" | "medium" | "high" | "critical";
}

export interface Run {
  id: string;
  /** Stable request identity. Sibling factory runs of the same request share this. */
  requestId?: string;
  title: string;
  plugin: string;
  requester: Requester;
  status: RunStatus;
  currentStage: StageKey;
  repairAttempts: number;
  costUsd: number;
  durationSec: number;
  promptVersion: string;
  rulesVersion: string;
  model: string;
  createdAt: string;
  spec: string;
  specFields: SpecFields;
  stages: Stage[];
  reviewerFeedback?: string;
  /** Optional link back to a structured Spec document. */
  specId?: string;
  /** Living knowledge spec this request is written against. */
  basedOnArticleId?: string;
}

export type SpecStatus = "draft" | "ready" | "in_progress" | "verified";

export type SpecCriterionCategory =
  | "happy_path"
  | "negative"
  | "security"
  | "boundary";

export type SpecPriority = "must" | "should";

export type SpecTestLevel =
  | "unit"
  | "integration"
  | "e2e"
  | "security"
  | "acceptance"
  | "manual"
  | "static"
  | "custom";

export type SpecTestSource = "generated" | "manual";

export type SpecTestResult = "pass" | "fail" | "not_run";

export type SpecLintCode =
  | "vague_word"
  | "ac_without_tests"
  | "missing_negative"
  | "unresolved_question"
  | "empty_non_goals";

export interface SpecTestCase {
  id: string;
  title: string;
  level: SpecTestLevel;
  /** Free-text kind when `level` is `custom`. */
  customKind?: string;
  expectedResult: string;
  lastResult: SpecTestResult;
  source?: SpecTestSource;
}

export interface SpecAcceptanceCriterion {
  id: string;
  given: string;
  when: string;
  then: string;
  category: SpecCriterionCategory;
  priority: SpecPriority;
  testCaseIds: string[];
}

export interface SpecOpenQuestion {
  id: string;
  question: string;
  assumption: string;
  resolved: boolean;
}

export interface SpecLintFinding {
  id: string;
  code: SpecLintCode;
  severity: "blocking" | "warning";
  message: string;
  suggestion: string;
  criterionId?: string;
}

export interface Spec {
  id: string;
  title: string;
  plugin: string;
  status: SpecStatus;
  intent: string;
  scope: string[];
  nonGoals: string[];
  contextFiles: string[];
  acceptanceCriteria: SpecAcceptanceCriterion[];
  testCases: SpecTestCase[];
  openQuestions: SpecOpenQuestion[];
  runIds: string[];
  /** Living knowledge spec this change spec updates. */
  basedOnArticleId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Rule {
  id: string;
  name: string;
  category: RuleCategory;
  source: RuleSource;
  status: RuleStatus;
  version: string;
  body: string;
  language: "php" | "yaml" | "regex" | "json";
  incidentsCaught: number;
  incidentsTotal: number;
  lastTriggered: string | null;
  versionHistory: { version: string; updatedAt: string; note: string }[];
}

export interface Incident {
  id: string;
  title: string;
  source: IncidentSource;
  category: RuleCategory;
  date: string;
  caughtByRuleIds: string[];
  description: string;
}

export interface PromptVersion {
  version: string;
  body: string;
  model: string;
  maxRepairAttempts: number;
  updatedAt: string;
  note: string;
}

export interface PromptConfig {
  stage: PromptStage;
  version: string;
  body: string;
  model: string;
  maxRepairAttempts: number;
  updatedAt: string;
  history: PromptVersion[];
}

export interface MetricsWeek {
  week: string;
  passRate: number;
  passRateFirstAttempt: number;
  avgRepairAttempts: number;
  avgCostPerPr: number;
  medianSpecToPrMin: number;
  reviewerEditRate: number;
}

export interface Metrics {
  aggregates: {
    passRateFirstAttempt: number;
    avgRepairAttempts: number;
    avgCostPerPr: number;
    medianSpecToPrMin: number;
    reviewerEditRate: number;
    securityFindingsEscapedToReview: number;
  };
  weekly: MetricsWeek[];
  repairAttemptsDistribution: { attempts: number; count: number }[];
  failuresByCheck: { check: CheckName; count: number }[];
  failuresByCause: { cause: FailureCause; count: number }[];
  mostTriggeredRules: {
    ruleId: string;
    ruleName: string;
    triggers: number;
  }[];
}

export interface Plugin {
  id: string;
  name: string;
  description: string;
}

/** OpenTelemetry span kinds. */
export type SpanKind = "INTERNAL" | "SERVER" | "CLIENT" | "PRODUCER" | "CONSUMER";

/** OpenTelemetry span status codes. */
export type SpanStatusCode = "UNSET" | "OK" | "ERROR";

export type AttributeValue = string | number | boolean;

export interface SpanStatus {
  code: SpanStatusCode;
  message?: string;
}

export interface SpanEvent {
  name: string;
  timestamp: string;
  attributes: Record<string, AttributeValue>;
}

export interface SpanLink {
  traceId: string;
  spanId: string;
  attributes: Record<string, AttributeValue>;
}

export interface Span {
  traceId: string;
  spanId: string;
  parentSpanId: string | null;
  name: string;
  kind: SpanKind;
  startTime: string;
  /** Null while the span is still open. */
  endTime: string | null;
  durationMs: number | null;
  status: SpanStatus;
  attributes: Record<string, AttributeValue>;
  events: SpanEvent[];
  links: SpanLink[];
}

export interface TraceResource {
  attributes: Record<string, AttributeValue>;
}

export interface Trace {
  traceId: string;
  /** W3C `traceparent` for the root span. */
  traceparent: string;
  runId: string;
  requestId: string;
  name: string;
  startTime: string;
  endTime: string | null;
  durationMs: number | null;
  status: SpanStatus;
  rootSpanId: string;
  resource: TraceResource;
  spans: Span[];
}

export type LogSeverity = "DEBUG" | "INFO" | "WARN" | "ERROR";

/** Log record correlated to a span via W3C trace and span IDs. */
export interface CorrelatedLog {
  timestamp: string;
  severity: LogSeverity;
  body: string;
  traceId: string;
  spanId: string;
  attributes: Record<string, AttributeValue>;
}

/** Product areas used to browse the living FormFlow specification. */
export type KnowledgeArea =
  | "forms"
  | "embed"
  | "submissions"
  | "emails"
  | "entries"
  | "settings"
  | "security";

export type KnowledgeStatus = "current" | "proposed" | "draft";

export type KnowledgeSource = "baseline" | "request";

export type KnowledgeRequestPhase = "draft" | "proposed" | "published";

export interface KnowledgeCriterion {
  id: string;
  given: string;
  when: string;
  then: string;
  category: SpecCriterionCategory;
  priority: SpecPriority;
}

export interface KnowledgeTestCase {
  id: string;
  title: string;
  expectedResult: string;
}

export interface KnowledgeDecision {
  id: string;
  question: string;
  decision: string;
}

/** Immutable snapshot of a living spec at one published version, or of a request spec. */
export interface KnowledgeSnapshot {
  title: string;
  summary: string;
  howItWorks: string;
  scope: string[];
  nonGoals: string[];
  acceptanceCriteria: KnowledgeCriterion[];
  testCases: KnowledgeTestCase[];
  contextFiles: string[];
  decisions: KnowledgeDecision[];
}

export interface KnowledgeVersion {
  version: string;
  publishedAt: string;
  note: string;
  source: KnowledgeSource;
  requestId?: string;
  specId?: string;
  snapshot: KnowledgeSnapshot;
}

/** A proposed or draft change from a factory request, waiting to be published. */
export interface KnowledgeChange {
  requestId: string;
  specId?: string;
  runId: string;
  title: string;
  phase: Exclude<KnowledgeRequestPhase, "published">;
  snapshot: KnowledgeSnapshot;
  updatedAt: string;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  area: KnowledgeArea;
  status: KnowledgeStatus;
  source: KnowledgeSource;
  summary: string;
  howItWorks: string;
  currentVersion: string;
  snapshot: KnowledgeSnapshot;
  versions: KnowledgeVersion[];
  proposedChanges: KnowledgeChange[];
  relatedRequestIds: string[];
  relatedSpecIds: string[];
  relatedArticleIds: string[];
  updatedAt: string;
}

/** Change spec captured from a request, whether or not it has been published. */
export interface KnowledgeRequestSpec {
  requestId: string;
  runId: string;
  specId?: string;
  articleId: string;
  title: string;
  area: KnowledgeArea;
  phase: KnowledgeRequestPhase;
  snapshot: KnowledgeSnapshot;
  requester: Requester;
  createdAt: string;
  updatedAt: string;
  publishedVersion?: string;
}

export interface KnowledgeGlossaryTerm {
  term: string;
  definition: string;
  articleId?: string;
}

export interface KnowledgeCatalog {
  articles: KnowledgeArticle[];
  requestSpecs: KnowledgeRequestSpec[];
  glossary: KnowledgeGlossaryTerm[];
}
