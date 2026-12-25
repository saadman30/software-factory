import { latestRun } from "./requests";
import type { Run, Spec, SpecStatus } from "./types";

const UNAPPROVED_STATUSES: SpecStatus[] = ["draft", "awaiting_approval", "closed"];
const ENDED_RUN_STATUSES: Run["status"][] = ["merged", "failed", "cancelled"];
const LEGACY_SPEC_STATUS: Record<string, SpecStatus> = {
  ready: "awaiting_approval",
  in_progress: "in_factory",
  verified: "approved",
};

export function isUnapprovedStatus(status: SpecStatus): boolean {
  return UNAPPROVED_STATUSES.includes(status);
}

export function isListedRequirement(spec: Spec): boolean {
  return Boolean(spec.id);
}

export function isApprovedRequirement(spec: Spec): boolean {
  return spec.status === "approved";
}

export function canRequestFactoryRun(spec: Spec, runs: Run[]): boolean {
  if (spec.status === "approved") return true;
  if (spec.status !== "in_factory") return false;
  const latest = latestFactoryRun(spec, runs);
  return Boolean(latest && (latest.status === "failed" || latest.status === "cancelled"));
}

export function isFactoryRun(run: Run): boolean {
  return run.status !== "draft" && run.status !== "ready";
}

export function runHasEnded(run: Run): boolean {
  return ENDED_RUN_STATUSES.includes(run.status);
}

export function linkedRunsForSpec(spec: Spec, runs: Run[]): Run[] {
  return runs.filter((run) => run.specId === spec.id || spec.runIds.includes(run.id));
}

export function latestFactoryRun(spec: Spec, runs: Run[]): Run | undefined {
  return latestRun(linkedRunsForSpec(spec, runs).filter(isFactoryRun));
}

export function normalizeSpecStatus(status: string): SpecStatus {
  if (
    status === "draft" ||
    status === "awaiting_approval" ||
    status === "closed" ||
    status === "approved" ||
    status === "in_factory" ||
    status === "merged"
  ) {
    return status;
  }
  return LEGACY_SPEC_STATUS[status] ?? "draft";
}

export function applyWorkflowStatus(spec: Spec, runs: Run[]): Spec {
  const status = normalizeSpecStatus(spec.status);
  const latest = latestFactoryRun({ ...spec, status }, runs);

  if (status === "draft" || status === "awaiting_approval" || status === "closed") {
    return { ...spec, status };
  }

  if (latest && !runHasEnded(latest)) {
    return { ...spec, status: "in_factory", frozenAt: spec.frozenAt ?? latest.createdAt };
  }

  if (latest?.status === "merged") {
    return {
      ...spec,
      status: "merged",
      approvedVersion: spec.approvedVersion ?? spec.version ?? "1",
      frozenAt: spec.frozenAt ?? latest.createdAt,
    };
  }

  if (latest && (latest.status === "failed" || latest.status === "cancelled")) {
    return {
      ...spec,
      status: "in_factory",
      approvedVersion: spec.approvedVersion ?? spec.version ?? "1",
      frozenAt: spec.frozenAt ?? latest.createdAt,
    };
  }

  if (status === "in_factory" || status === "approved" || status === "merged") {
    return {
      ...spec,
      status: status === "merged" ? "merged" : "approved",
      approvedVersion: spec.approvedVersion ?? spec.version ?? "1",
      frozenAt: spec.frozenAt ?? spec.updatedAt,
    };
  }

  return { ...spec, status };
}

export function remapClarifyingRun(run: Run): Run {
  if (run.status !== "clarifying") return run;
  return {
    ...run,
    status: "awaiting_plan",
    currentStage: "plan",
    stages: run.stages.map((stage) => {
      if (stage.key === "clarify") {
        return {
          ...stage,
          status: "skipped",
          output: "Clarification happened on the requirement before approval.",
        };
      }
      if (stage.key === "plan") {
        return {
          ...stage,
          status: "done",
          startedAt: stage.startedAt ?? run.createdAt,
          durationSec: stage.durationSec ?? 28,
          output: stage.output || "Plan ready for a person to approve.",
        };
      }
      return stage;
    }),
  };
}

export function workHrefForSpec(spec: Spec): string {
  return `/requirements/${spec.id}`;
}
