import type { RequesterRole, RunStatus, SpecStatus, StageKey } from "./types";

export const product = {
  name: "Plugin Factory",
  plugin: "FormFlow",
  tagline: "Write a requirement, approve it, then request a factory run.",
};

export const roleLabel: Record<RequesterRole, string> = {
  support: "Support",
  pm: "Product",
  cto: "Engineering lead",
  dev: "Developer",
};

export const urgencyLabel = {
  low: "Low — can wait",
  medium: "Medium — this week",
  high: "High — soon",
  critical: "Critical — blocking people now",
} as const;

export const runStatusCopy: Record<
  RunStatus,
  { label: string; next: string; tone: "attention" | "progress" | "ready" | "done" | "failed" }
> = {
  draft: {
    label: "Draft",
    next: "Finish the requirement, then submit it for approval.",
    tone: "attention",
  },
  ready: {
    label: "Ready to send",
    next: "The requirement is complete. Submit it for approval.",
    tone: "ready",
  },
  clarifying: {
    label: "Planning the change",
    next: "Clarification already happened on the requirement. Open Queue to follow the factory run.",
    tone: "progress",
  },
  planning: {
    label: "Planning the change",
    next: "Watch the live plan step. Pause or cancel from the run sidebar.",
    tone: "progress",
  },
  awaiting_plan: {
    label: "Approve the plan",
    next: "Read the plan, then approve it or send it back before any code is written.",
    tone: "attention",
  },
  awaiting_local_build: {
    label: "Ready for local build",
    next: "Open this approved handoff in Codex or Cursor and build in your local checkout.",
    tone: "ready",
  },
  generating: {
    label: "Writing the code",
    next: "Watch the live write step. Pause or cancel from the run sidebar.",
    tone: "progress",
  },
  verifying: {
    label: "Running checks",
    next: "Watch the live check step. Pause or cancel from the run sidebar.",
    tone: "progress",
  },
  passed: {
    label: "Ready for your review",
    next: "Review the pull request, then approve and merge or request changes.",
    tone: "ready",
  },
  failed: {
    label: "Checks failed",
    next: "Review what failed, then re-run the checks or request changes.",
    tone: "failed",
  },
  needs_human: {
    label: "Needs your decision",
    next: "A person needs to decide what to do next. Merge stays closed until that decision is written.",
    tone: "attention",
  },
  paused: {
    label: "Paused",
    next: "This request is paused. Resume it when the factory should continue.",
    tone: "attention",
  },
  cancelled: {
    label: "Cancelled",
    next: "This request was cancelled. Open it to see what happened.",
    tone: "failed",
  },
  merged: {
    label: "Merged",
    next: "This change is merged. Release and rollback live on the Releases page.",
    tone: "done",
  },
};

export const specStatusCopy: Record<SpecStatus, { label: string; help: string }> = {
  draft: {
    label: "Draft",
    help: "Still being written. Finish the requirement, then submit it for approval.",
  },
  awaiting_approval: {
    label: "Awaiting approval",
    help: "The requirement is waiting for the engineering lead to approve, send back, or close it.",
  },
  closed: {
    label: "Closed",
    help: "This requirement was closed. Anyone who can write requirements can reopen it.",
  },
  approved: {
    label: "Approved",
    help: "This requirement is approved. The engineering lead can request a factory run.",
  },
  in_factory: {
    label: "In the factory",
    help: "A factory run is following this requirement. Open the run for plan, checks, and review.",
  },
  merged: {
    label: "Merged",
    help: "This change is merged. The linked spec now describes the new behavior.",
  },
};

export const stageCopy: Record<
  StageKey,
  { label: string; short: string; description: string }
> = {
  intake: {
    label: "Requirement received",
    short: "Intake",
    description: "The approved requirement is captured for this factory run.",
  },
  clarify: {
    label: "Clarify the request",
    short: "Clarify",
    description: "Clarification happens on the requirement, before approval.",
  },
  plan: {
    label: "Plan the change",
    short: "Plan",
    description: "The factory lists files, tests, and risks before writing code.",
  },
  generate: {
    label: "Write the code",
    short: "Write code",
    description: "The factory produces a code change you can inspect.",
  },
  verify: {
    label: "Run checks",
    short: "Checks",
    description: "Style, safety, tests, and plugin checks run automatically.",
  },
  present: {
    label: "Review the pull request",
    short: "Review",
    description: "You review the result and decide whether to merge.",
  },
};

export const stageOrder: StageKey[] = [
  "intake",
  "plan",
  "generate",
  "verify",
  "present",
];

export const checkCopy: Record<
  | "PHPCS"
  | "PHPStan"
  | "Plugin Check"
  | "PHPUnit"
  | "Boot test"
  | "Security rules",
  { label: string; help: string }
> = {
  PHPCS: {
    label: "Code style",
    help: "Follows WordPress coding style",
  },
  PHPStan: {
    label: "Code safety",
    help: "Looks for likely bugs before the change runs",
  },
  "Plugin Check": {
    label: "Plugin rules",
    help: "Checks WordPress.org plugin requirements",
  },
  PHPUnit: {
    label: "Automated tests",
    help: "Runs the tests that cover this change",
  },
  "Boot test": {
    label: "Plugin starts",
    help: "Confirms FormFlow still loads after the change",
  },
  "Security rules": {
    label: "Security",
    help: "Looks for unsafe queries, missing permission checks, and similar issues",
  },
};

export type RunBucket = "needs_you" | "in_progress" | "done" | "failed";

export function runBucket(status: RunStatus): RunBucket {
  switch (status) {
    case "draft":
    case "ready":
    case "clarifying":
    case "awaiting_plan":
    case "awaiting_local_build":
    case "needs_human":
    case "paused":
    case "passed":
      return "needs_you";
    case "planning":
    case "generating":
    case "verifying":
      return "in_progress";
    case "failed":
    case "cancelled":
      return "failed";
    case "merged":
      return "done";
  }
}

export const bucketLabel: Record<RunBucket | "all", string> = {
  all: "All runs",
  needs_you: "Needs me",
  in_progress: "In factory",
  failed: "Failed",
  done: "Merged",
};
