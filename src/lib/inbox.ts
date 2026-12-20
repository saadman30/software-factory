import { runBucket, runStatusCopy } from "./copy";
import { buildRunOps, slaRemainingHours } from "./ops";
import type { FactoryUser } from "./ops-types";
import { requestIdFor } from "./requests";
import type { Run } from "./types";

export function personNeedsRun(user: FactoryUser, run: Run): boolean {
  if (runBucket(run.status) !== "needs_you" && run.status !== "failed") return false;
  const ops = buildRunOps(run);
  if (run.status === "clarifying") {
    return user.permissions.includes("answer_clarify");
  }
  if (run.status === "awaiting_plan") {
    return user.permissions.includes("approve_plan");
  }
  if (run.status === "needs_human") {
    return user.permissions.includes("review") || ops.requiredReviewer === user.name;
  }
  if (run.status === "passed") {
    return user.permissions.includes("review") || user.permissions.includes("merge");
  }
  if (run.status === "draft" || run.status === "ready" || run.status === "paused") {
    return run.requester.name === user.name || user.permissions.includes("create_request");
  }
  if (run.status === "failed") {
    return user.permissions.includes("review") || user.permissions.includes("operate_queue");
  }
  return ops.owner === user.name || run.requester.name === user.name;
}

export function inboxScore(run: Run): number {
  const ops = buildRunOps(run);
  const remaining = slaRemainingHours(run, ops.slaHours);
  return remaining;
}

export function sortInbox(runs: Run[]): Run[] {
  return [...runs].sort((a, b) => inboxScore(a) - inboxScore(b));
}

export function nextActionLabel(run: Run): string {
  return runStatusCopy[run.status].next;
}

export function requestKey(run: Run): string {
  return requestIdFor(run);
}
