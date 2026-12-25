import { runStatusCopy, specStatusCopy } from "./copy";
import type { RunStatus, SpecStatus, StageStatus } from "./types";
import { formatDuration, formatUsd } from "./format";

export { formatDuration, formatUsd };

export const runStatusLabel: Record<RunStatus, string> = {
  draft: runStatusCopy.draft.label,
  ready: runStatusCopy.ready.label,
  clarifying: runStatusCopy.clarifying.label,
  planning: runStatusCopy.planning.label,
  awaiting_plan: runStatusCopy.awaiting_plan.label,
  awaiting_local_build: runStatusCopy.awaiting_local_build.label,
  generating: runStatusCopy.generating.label,
  verifying: runStatusCopy.verifying.label,
  passed: runStatusCopy.passed.label,
  failed: runStatusCopy.failed.label,
  needs_human: runStatusCopy.needs_human.label,
  paused: runStatusCopy.paused.label,
  cancelled: runStatusCopy.cancelled.label,
  merged: runStatusCopy.merged.label,
};

export const specStatusLabel: Record<SpecStatus, string> = {
  draft: specStatusCopy.draft.label,
  awaiting_approval: specStatusCopy.awaiting_approval.label,
  closed: specStatusCopy.closed.label,
  approved: specStatusCopy.approved.label,
  in_factory: specStatusCopy.in_factory.label,
  merged: specStatusCopy.merged.label,
};

export function runStatusClass(status: RunStatus): string {
  switch (status) {
    case "ready":
    case "passed":
    case "awaiting_local_build":
      return "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30";
    case "merged":
      return "bg-emerald-600/12 text-emerald-800 dark:text-emerald-300 border-emerald-600/30";
    case "draft":
    case "clarifying":
    case "awaiting_plan":
    case "needs_human":
    case "paused":
      return "bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-500/30";
    case "planning":
    case "generating":
    case "verifying":
      return "bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/30";
    case "failed":
    case "cancelled":
      return "bg-red-500/12 text-red-800 dark:text-red-300 border-red-500/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

export function specStatusClass(status: SpecStatus): string {
  switch (status) {
    case "approved":
    case "merged":
      return "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30";
    case "draft":
    case "awaiting_approval":
      return "bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-500/30";
    case "in_factory":
      return "bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/30";
    case "closed":
      return "bg-red-500/12 text-red-800 dark:text-red-300 border-red-500/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

export function stageStatusClass(status: StageStatus): string {
  switch (status) {
    case "done":
      return "text-emerald-700 dark:text-emerald-400";
    case "running":
      return "text-sky-700 dark:text-sky-400";
    case "failed":
      return "text-red-700 dark:text-red-400";
    case "skipped":
      return "text-muted-foreground";
    default:
      return "text-muted-foreground";
  }
}
