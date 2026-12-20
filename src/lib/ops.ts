import { factoryNowMs } from "./clock";
import { COST_POLICY } from "./ops-data";
import type { ExtraCheck, RiskLevel, RunOps } from "./ops-types";
import type { Run } from "./types";

const EXTRA_CHECKS: ExtraCheck["name"][] = [
  "Browser e2e",
  "Visual regression",
  "Accessibility",
  "WP/PHP matrix",
  "Performance",
  "Secret scan",
  "Dependency CVEs",
];

export function riskForRun(run: Run): RiskLevel {
  const text = `${run.title} ${run.spec}`.toLowerCase();
  if (
    run.specFields.urgency === "critical" ||
    text.includes("sql") ||
    text.includes("auth") ||
    text.includes("security")
  ) {
    return "high";
  }
  if (run.specFields.urgency === "high" || text.includes("delete") || text.includes("license")) {
    return "medium";
  }
  return "low";
}

function extraChecksFor(run: Run): ExtraCheck[] {
  const finished = ["passed", "failed", "needs_human", "merged"].includes(run.status);
  return EXTRA_CHECKS.map((name) => {
    if (!finished) {
      return { name, status: "pending" as const, detail: "Runs after the six required checks." };
    }
    if (run.status === "failed" && (name === "Browser e2e" || name === "WP/PHP matrix")) {
      return { name, status: "fail" as const, detail: "The change still breaks a visitor or compatibility path." };
    }
    if (run.id === "run-003" && name === "Secret scan") {
      return { name, status: "pass" as const, detail: "No license keys or tokens in the diff." };
    }
    if (name === "Visual regression" && run.status === "needs_human") {
      return { name, status: "skipped" as const, detail: "Waiting on the open product decision." };
    }
    return { name, status: "pass" as const, detail: "No extra finding on this run." };
  });
}

export function buildRunOps(run: Run, siblings: Run[] = [], catalog: Run[] = siblings): RunOps {
  const risk = riskForRun(run);
  const requestId = run.requestId ?? run.id;
  const duplicate = catalog.find(
    (item) =>
      (item.requestId ?? item.id) !== requestId &&
      item.title.toLowerCase().slice(0, 24) === run.title.toLowerCase().slice(0, 24)
  );
  const generate = run.stages.find((stage) => stage.key === "generate");
  const contextFiles =
    generate?.diffs?.map((diff) => diff.path) ??
    run.stages.find((stage) => stage.key === "plan")?.plan?.filesToTouch.map((file) => file.path) ??
    [];

  return {
    runId: run.id,
    owner: risk === "high" ? "Casey Dev" : run.requester.name,
    watchers: ["Jordan PM", "Riley CTO"],
    requiredReviewer: risk === "high" ? "Riley CTO" : risk === "medium" ? "Casey Dev" : "Jordan PM",
    risk,
    duplicateOf: duplicate
      ? { runId: duplicate.id, title: duplicate.title, reason: "The titles describe the same FormFlow change." }
      : run.id === "run-001"
        ? {
            runId: "run-001",
            title: "Support #4821",
            reason: "A Help Scout ticket describes the same confirmation-email time zone issue.",
          }
        : undefined,
    source: run.id === "run-001" ? "ticket" : "console",
    slaHours: run.specFields.urgency === "critical" ? 8 : run.specFields.urgency === "high" ? 24 : 48,
    extraChecks: extraChecksFor(run),
    previewUrl: `https://preview.formflow.example/${run.id}`,
    previewLabel: `Preview ${run.title}`,
    contextFiles: contextFiles.length > 0 ? contextFiles : ["includes/class-formflow-plugin.php"],
    priorRuns: siblings
      .filter((item) => item.id !== run.id)
      .slice(0, 2)
      .map((item) => ({
        runId: item.id,
        title: item.title,
        lesson: `Earlier run ended as ${item.status.replace("_", " ")}.`,
      })),
    relatedIncidents:
      risk === "high"
        ? [{ id: "inc-005", title: "Unprepared $wpdb query in FormFlow entry search" }]
        : [{ id: "inc-011", title: "Timezone missing from form confirmation email" }],
    areaOwner: run.specFields.screenArea || "FormFlow",
    tokenBudget: 80_000,
    tokensUsed: Math.round(run.costUsd * 18_000),
    spendCapUsd: COST_POLICY.requestCapUsd,
    modelRoute: risk === "high" ? COST_POLICY.highRiskModel : run.model,
    autonomy: risk === "high" ? "ask_plan" : "ask_merge",
    agentId: `ff-agent-${run.id.replace("run-", "")}`,
    sandbox: `sandbox/${run.id}`,
    decisionRequired: run.status === "needs_human",
  };
}

export function slaRemainingHours(run: Run, slaHours: number, nowMs = factoryNowMs()): number {
  const ageHours = Math.max(0, (nowMs - new Date(run.createdAt).getTime()) / 36e5);
  return slaHours - ageHours;
}

export function slaLabel(run: Run, slaHours: number, nowMs = factoryNowMs()): string {
  if (["merged", "cancelled"].includes(run.status)) return "Closed";
  const remaining = slaRemainingHours(run, slaHours, nowMs);
  if (remaining < 0) return `${formatHours(-remaining)} late`;
  if (remaining <= Math.max(2, slaHours * 0.25)) return `Due in ${formatHours(remaining)}`;
  return `${formatHours(remaining)} left`;
}

function formatHours(hours: number): string {
  const rounded = Math.max(1, Math.round(hours));
  if (rounded < 24) return rounded === 1 ? "1 hour" : `${rounded} hours`;
  const days = Math.round(rounded / 24);
  return days === 1 ? "1 day" : `${days} days`;
}
