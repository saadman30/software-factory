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
} from "./ops-types";

export const FACTORY_USERS: FactoryUser[] = [
  {
    id: "user-alex",
    name: "Alex Support",
    role: "support",
    title: "Support",
    permissions: ["create_request", "answer_clarify"],
    lastActiveAt: "2026-03-16T10:12:00Z",
  },
  {
    id: "user-jordan",
    name: "Jordan PM",
    role: "pm",
    title: "Product",
    permissions: ["create_request", "answer_clarify", "approve_plan", "review", "assign"],
    lastActiveAt: "2026-03-16T11:04:00Z",
  },
  {
    id: "user-riley",
    name: "Riley CTO",
    role: "cto",
    title: "Engineering lead",
    permissions: [
      "create_request",
      "answer_clarify",
      "approve_plan",
      "review",
      "merge",
      "merge_high_risk",
      "assign",
      "operate_queue",
      "edit_rules",
      "edit_instructions",
      "promote_pack",
      "run_evals",
      "release",
      "rollback",
      "kill_switch",
      "view_audit",
    ],
    lastActiveAt: "2026-03-16T11:40:00Z",
  },
  {
    id: "user-casey",
    name: "Casey Dev",
    role: "dev",
    title: "Developer",
    permissions: [
      "create_request",
      "answer_clarify",
      "approve_plan",
      "review",
      "merge",
      "assign",
      "operate_queue",
      "run_evals",
      "release",
    ],
    lastActiveAt: "2026-03-16T09:48:00Z",
  },
];

export const NOTIFICATIONS: NotificationItem[] = [
  {
    id: "ntf-1",
    title: "Approve the closed-form plan",
    body: "The factory finished planning “Block submissions when a form is closed.” Code waits until a person approves.",
    href: "/requests/run-008",
    createdAt: "2026-03-15T09:16:42Z",
    kind: "plan",
    unread: true,
    audience: ["user-jordan", "user-riley", "user-casey"],
  },
  {
    id: "ntf-2",
    title: "A request needs your decision",
    body: "Public-form authorization is still open on the SQL lookup fix.",
    href: "/requests/run-003",
    createdAt: "2026-03-14T16:16:25Z",
    kind: "decision",
    unread: true,
    audience: ["user-riley", "user-casey"],
  },
  {
    id: "ntf-3",
    title: "Ready for review",
    body: "Confirmation email time zone passed checks and is waiting for merge.",
    href: "/requests/run-001",
    createdAt: "2026-03-16T11:20:00Z",
    kind: "review",
    unread: true,
    audience: ["user-jordan", "user-riley", "user-casey"],
  },
  {
    id: "ntf-4",
    title: "Instruction eval finished",
    body: "Candidate instructions v1.4 passed 5 of 6 golden FormFlow requests.",
    href: "/evals",
    createdAt: "2026-03-16T08:00:00Z",
    kind: "eval",
    unread: false,
    audience: ["user-riley", "user-casey"],
  },
];

export const AUDIT_EVENTS: AuditEvent[] = [
  {
    id: "aud-1",
    at: "2026-03-16T11:22:00Z",
    actor: "Riley CTO",
    action: "Merged request",
    target: "run-004",
    detail: "Published entries list v1.2 to Knowledge.",
  },
  {
    id: "aud-2",
    at: "2026-03-15T18:04:00Z",
    actor: "Casey Dev",
    action: "Requested changes",
    target: "run-009",
    detail: "Delete still fatals after the repair cap.",
  },
  {
    id: "aud-3",
    at: "2026-03-14T16:16:25Z",
    actor: "Factory agent ff-agent-03",
    action: "Stopped for a person",
    target: "run-003",
    detail: "Left TODO(human) on public-form authorization.",
  },
  {
    id: "aud-4",
    at: "2026-03-12T10:00:00Z",
    actor: "Riley CTO",
    action: "Published safety rules",
    target: "rules v0.4",
    detail: "Added autoload and late-escaping checks after incidents.",
  },
];

export const INTAKE_ITEMS: IntakeItem[] = [
  {
    id: "in-1",
    channel: "ticket",
    title: "Support #4821 — confirmation email has no time zone",
    from: "Help Scout",
    receivedAt: "2026-03-16T09:10:00Z",
    summary: "EU submitters see a time with no zone. This looks like the open confirmation-email request.",
    suggestedDuplicateRunId: "run-001",
  },
  {
    id: "in-2",
    channel: "email",
    title: "License screen goes blank when the key is empty",
    from: "billing@formflow.example",
    receivedAt: "2026-03-15T14:22:00Z",
    summary: "A customer opened Settings → License with an empty key and saw a blank admin page.",
  },
  {
    id: "in-3",
    channel: "github",
    title: "Issue #88 — rate-limit the public submit route",
    from: "github.com/formflow/plugin",
    receivedAt: "2026-03-14T19:40:00Z",
    summary: "Public REST submit can be hammered. Needs a limit and a clear error.",
  },
];

export const EVAL_CASES: EvalCase[] = [
  {
    id: "eval-1",
    title: "Confirmation email time zone",
    requestId: "run-001",
    baseline: "pass",
    candidate: "pass",
    passAt3: 1,
    notes: "Golden request from a merged change. Candidate kept the first-attempt pass.",
  },
  {
    id: "eval-2",
    title: "Blank license settings screen",
    requestId: "run-002",
    baseline: "pass",
    candidate: "pass",
    passAt3: 0.67,
    notes: "Still needs one repair on two of three candidate runs.",
  },
  {
    id: "eval-3",
    title: "SQL lookup authorization",
    requestId: "run-003",
    baseline: "fail",
    candidate: "fail",
    passAt3: 0,
    notes: "Both packs stop for a person. That is the expected outcome.",
  },
  {
    id: "eval-4",
    title: "Closed form submissions",
    requestId: "run-008",
    baseline: "pass",
    candidate: "pending",
    passAt3: 0,
    notes: "Candidate pack has not finished this replay yet.",
  },
  {
    id: "eval-5",
    title: "Form delete with leftover entries",
    requestId: "run-009",
    baseline: "fail",
    candidate: "pass",
    passAt3: 0.67,
    notes: "Candidate recovered a previously failed delete path.",
  },
  {
    id: "eval-6",
    title: "Entries CSV export",
    requestId: "run-005",
    baseline: "pass",
    candidate: "pass",
    passAt3: 1,
    notes: "Stable across three candidate runs.",
  },
];

export const FEEDBACK_INSIGHTS: FeedbackInsight[] = [
  {
    id: "fb-1",
    runId: "run-002",
    note: "Reviewer escaped one extra admin notice the generator missed.",
    suggestedTarget: "instruction",
    suggestion: "Tell the generator to escape every admin notice, including empty-state copy.",
    status: "open",
  },
  {
    id: "fb-2",
    runId: "run-003",
    note: "Public-form auth was left as TODO(human).",
    suggestedTarget: "knowledge",
    suggestion: "Record the public lookup decision on the entry lookup living spec.",
    status: "open",
  },
  {
    id: "fb-3",
    runId: "run-009",
    note: "Delete still fatals when entries remain.",
    suggestedTarget: "rule",
    suggestion: "Add a rule that form delete must handle leftover entries without a PHP fatal.",
    status: "open",
  },
];

export const RELEASES: ReleaseItem[] = [
  {
    id: "rel-004",
    runId: "run-004",
    title: "Show the form name on the entries list",
    version: "1.8.2",
    staging: "live",
    wpOrg: "published",
    health: "healthy",
    mergedAt: "2026-03-12T15:10:00Z",
  },
  {
    id: "rel-011",
    runId: "run-011",
    title: "Keep entry tooltips from overflowing",
    version: "1.8.1",
    staging: "live",
    wpOrg: "published",
    health: "healthy",
    mergedAt: "2026-03-04T11:40:00Z",
  },
];

export const DORA: DoraMetrics = {
  leadTimeHours: 6.5,
  deployFrequencyPerWeek: 2.4,
  changeFailRate: 0.08,
  recoveryHours: 1.8,
  reworkRate: 0.18,
};

export const PACK_ROLLOUTS: PackRollout[] = [
  {
    pack: "instructions",
    current: "1.3",
    candidate: "1.4",
    mode: "shadow",
    canaryShare: 0,
    evalPassRate: 0.83,
  },
  {
    pack: "rules",
    current: "0.4",
    candidate: "0.5",
    mode: "current",
    canaryShare: 0,
    evalPassRate: 0.75,
  },
];

export const PLUGIN_CATALOG: PluginCatalogItem[] = [
  {
    id: "formflow",
    name: "FormFlow",
    status: "live",
    summary: "The live factory line: forms, embeds, submissions, emails, and entries.",
  },
  {
    id: "mailflow",
    name: "MailFlow",
    status: "onboarding",
    summary: "Next plugin in the catalog. Specs and rules are being written.",
  },
  {
    id: "formflow-blocks",
    name: "FormFlow Blocks",
    status: "planned",
    summary: "Planned after FormFlow’s release and rollback path is in daily use.",
  },
];

export const FACTORY_SECURITY: FactorySecurity = {
  agentIdentity: "Each run gets factory-agent identity, delegated from the signed-in person.",
  sandboxPolicy: "The agent writes only inside the FormFlow workspace for that run.",
  egress: "Outbound calls are limited to WordPress.org, Packagist, and the license check host.",
  secrets: "License keys and tokens stay in the vault. The agent sees placeholders.",
  injectionDefense: "Ticket and email text is treated as untrusted and cannot change factory policy.",
  toolScope: ["Read FormFlow files", "Write the run branch", "Run the check suite", "Open a pull request"],
};

export const COST_POLICY: CostPolicy = {
  requestCapUsd: 8,
  weeklyBudgetUsd: 120,
  weeklySpendUsd: 46.8,
  fallbackModel: "claude-sonnet-4",
  highRiskModel: "claude-opus-4",
};
