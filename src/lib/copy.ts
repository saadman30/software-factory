import type { RequesterRole, RunStatus, SpecStatus, StageKey } from "./types";

export const product = {
  name: "Plugin Factory",
  plugin: "FormFlow",
  tagline: "Turn a plain-language request into a checked FormFlow pull request.",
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
    next: "Finish the requirements on this request, then send it to the factory.",
    tone: "attention",
  },
  ready: {
    label: "Ready to send",
    next: "Requirements are complete. Send this request to the factory.",
    tone: "ready",
  },
  clarifying: {
    label: "Waiting for answers",
    next: "Answer the factory’s follow-up questions so it can write a clear plan.",
    tone: "attention",
  },
  planning: {
    label: "Planning the change",
    next: "Watch the live plan step. Pause or cancel from the request sidebar.",
    tone: "progress",
  },
  awaiting_plan: {
    label: "Approve the plan",
    next: "Read the plan, then approve it or send it back before any code is written.",
    tone: "attention",
  },
  generating: {
    label: "Writing the code",
    next: "Watch the live write step. Pause or cancel from the request sidebar.",
    tone: "progress",
  },
  verifying: {
    label: "Running checks",
    next: "Watch the live check step. Pause or cancel from the request sidebar.",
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
    help: "Still being written. Finish the missing details before sending it to the factory.",
  },
  ready: {
    label: "Ready to send",
    help: "The spec is complete enough for the factory to start.",
  },
  in_progress: {
    label: "In the factory",
    help: "A request based on this spec is currently running.",
  },
  verified: {
    label: "Verified",
    help: "A run using this spec passed checks.",
  },
};

export const stageCopy: Record<
  StageKey,
  { label: string; short: string; description: string }
> = {
  intake: {
    label: "Request received",
    short: "Request",
    description: "The original request is captured in plain language.",
  },
  clarify: {
    label: "Clarify the request",
    short: "Clarify",
    description: "The factory asks questions and writes acceptance criteria.",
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
  "clarify",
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
  all: "All requests",
  needs_you: "Needs me",
  in_progress: "In factory",
  failed: "Failed",
  done: "Merged",
};
