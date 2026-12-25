import { requestIdFor, runsForRequest } from "./requests";
import type {
  AttributeValue,
  Check,
  CheckName,
  CorrelatedLog,
  LogSeverity,
  Run,
  Span,
  SpanEvent,
  SpanKind,
  SpanStatus,
  Stage,
  StageKey,
  Trace,
} from "./types";

export const TRACE_SERVICE = {
  name: "plugin-factory",
  namespace: "formflow",
  version: "0.1.0",
  environment: "prototype",
} as const;

const CHECK_SPAN: Record<CheckName, string> = {
  PHPCS: "phpcs",
  PHPStan: "phpstan",
  "Plugin Check": "plugin_check",
  PHPUnit: "phpunit",
  "Boot test": "boot",
  "Security rules": "security_rules",
};

const LLM_STAGES: Partial<Record<StageKey, "clarifier" | "planner" | "generator">> = {
  clarify: "clarifier",
  plan: "planner",
  generate: "generator",
};

export interface BuildTraceOptions {
  siblingRuns?: Run[];
  nowMs?: number;
}

export interface SpanNode {
  span: Span;
  depth: number;
}

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Deterministic hex ID. W3C forbids the all-zero value. */
export function hexId(seed: string, hexChars: 16 | 32): string {
  let out = "";
  let counter = 0;
  while (out.length < hexChars) {
    const a = fnv1a(`${counter}:${seed}`);
    const b = fnv1a(`${seed}:${counter}:otel`);
    out += a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
    counter += 1;
  }
  const id = out.slice(0, hexChars);
  return /^0+$/.test(id) ? `${"0".repeat(hexChars - 1)}1` : id;
}

export function traceIdForRun(runId: string): string {
  return hexId(`trace:${runId}`, 32);
}

export function spanIdFor(runId: string, name: string): string {
  return hexId(`span:${runId}:${name}`, 16);
}

/** W3C Trace Context `traceparent` (`00-{traceId}-{spanId}-{flags}`). */
export function formatTraceparent(traceId: string, spanId: string, sampled = true): string {
  return `00-${traceId}-${spanId}-${sampled ? "01" : "00"}`;
}

export function parseTraceparent(value: string): {
  version: string;
  traceId: string;
  spanId: string;
  sampled: boolean;
} | null {
  const match = /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/.exec(
    value.trim().toLowerCase()
  );
  if (!match) return null;
  if (match[2] === "0".repeat(32) || match[3] === "0".repeat(16)) return null;
  return {
    version: match[1],
    traceId: match[2],
    spanId: match[3],
    sampled: match[4] === "01",
  };
}

function addMs(iso: string, ms: number): string {
  return new Date(new Date(iso).getTime() + ms).toISOString();
}

function durationBetween(start: string, end: string): number {
  return Math.max(0, new Date(end).getTime() - new Date(start).getTime());
}

function stageWindow(
  stage: Stage,
  fallbackStart: string,
  nowMs: number,
  openFallbackMs: number
): { start: string; end: string | null; durationMs: number | null; open: boolean } {
  const start = stage.startedAt ?? fallbackStart;
  if (stage.status === "running") {
    const wallElapsed = Math.max(0, nowMs - new Date(start).getTime());
    const stale = wallElapsed > 24 * 60 * 60 * 1000;
    return {
      start,
      end: null,
      durationMs: stale ? Math.max(1000, openFallbackMs) : wallElapsed,
      open: true,
    };
  }
  const durationSec = stage.durationSec ?? (stage.status === "skipped" ? 0 : 1);
  const end = addMs(start, durationSec * 1000);
  return { start, end, durationMs: durationSec * 1000, open: false };
}

function parseLogTimestamp(line: string, fallback: string): string {
  const match = /\[(\d{2}:\d{2}:\d{2})\]/.exec(line);
  if (!match) return fallback;
  const day = fallback.slice(0, 10);
  return `${day}T${match[1]}Z`;
}

function severityForLog(line: string, failed: boolean): LogSeverity {
  const lower = line.toLowerCase();
  if (failed || /\b(error|fail|fatal|exhausted)\b/.test(lower)) return "ERROR";
  if (/\b(warn|todo\(human\)|needs_human)\b/.test(lower)) return "WARN";
  if (/\b(debug)\b/.test(lower)) return "DEBUG";
  return "INFO";
}

function eventsFromLogs(logs: string[], fallback: string, failed: boolean): SpanEvent[] {
  return logs.map((line) => ({
    name: "log",
    timestamp: parseLogTimestamp(line, fallback),
    attributes: {
      "log.severity": severityForLog(line, failed),
      "log.body": line,
    },
  }));
}

function exceptionEvent(timestamp: string, type: string, message: string): SpanEvent {
  return {
    name: "exception",
    timestamp,
    attributes: {
      "exception.type": type,
      "exception.message": message,
    },
  };
}

function findingEvents(check: Check, timestamp: string): SpanEvent[] {
  return check.findings.map((finding) => ({
    name: "factory.check.finding",
    timestamp,
    attributes: {
      "code.file.path": finding.file,
      "code.line.number": finding.line,
      "factory.check.rule": finding.rule,
      "factory.check.severity": finding.severity,
      "factory.check.message": finding.message,
    },
  }));
}

function tokenUsage(durationMs: number): { input: number; output: number } {
  const seconds = Math.max(1, Math.round(durationMs / 1000));
  return {
    input: 480 + seconds * 22,
    output: 90 + seconds * 8,
  };
}

function genAiAttributes(
  run: Run,
  operation: string,
  durationMs: number
): Record<string, AttributeValue> {
  const usage = tokenUsage(durationMs);
  return {
    "gen_ai.operation.name": "chat",
    "gen_ai.provider.name": "anthropic",
    "gen_ai.system": "anthropic",
    "gen_ai.request.model": run.model,
    "gen_ai.response.model": run.model,
    "gen_ai.usage.input_tokens": usage.input,
    "gen_ai.usage.output_tokens": usage.output,
    "factory.instruction.stage": operation,
    "factory.instruction.version": run.promptVersion,
  };
}

class SpanSink {
  readonly spans: Span[] = [];

  constructor(
    private readonly runId: string,
    readonly traceId: string
  ) {}

  id(name: string): string {
    return spanIdFor(this.runId, name);
  }

  add(input: {
    name: string;
    parent: string | null;
    kind: SpanKind;
    start: string;
    end: string | null;
    durationMs: number | null;
    status: SpanStatus;
    attributes?: Record<string, AttributeValue>;
    events?: SpanEvent[];
    links?: Span["links"];
  }): Span {
    const span: Span = {
      traceId: this.traceId,
      spanId: this.id(input.name),
      parentSpanId: input.parent,
      name: input.name,
      kind: input.kind,
      startTime: input.start,
      endTime: input.end,
      durationMs: input.durationMs,
      status: input.status,
      attributes: input.attributes ?? {},
      events: input.events ?? [],
      links: input.links ?? [],
    };
    this.spans.push(span);
    return span;
  }
}

function rootStatus(run: Run): SpanStatus {
  if (run.status === "failed") {
    return { code: "ERROR", message: "Factory run failed" };
  }
  if (
    run.status === "passed" ||
    run.status === "merged" ||
    run.status === "needs_human" ||
    run.status === "awaiting_plan" ||
    run.status === "awaiting_local_build" ||
    run.status === "paused"
  ) {
    return {
      code: "OK",
      message:
        run.status === "needs_human"
          ? "Stopped for a human decision"
          : run.status === "awaiting_plan"
            ? "Waiting for plan approval"
            : run.status === "awaiting_local_build"
              ? "Approved MCP handoff ready for local build"
            : run.status === "paused"
              ? "Paused by a person"
              : undefined,
    };
  }
  if (run.status === "cancelled") {
    return { code: "ERROR", message: "Cancelled by a person" };
  }
  return { code: "UNSET" };
}

function stageStatus(stage: Stage): SpanStatus {
  if (stage.status === "failed") {
    return { code: "ERROR", message: `${stage.key} failed` };
  }
  if (stage.status === "done" || stage.status === "skipped") {
    return { code: "OK" };
  }
  return { code: "UNSET" };
}

function checkFailed(check: Check): boolean {
  return check.status === "fail" || check.findings.some((finding) => finding.severity === "error");
}

function splitWindow(
  start: string,
  durationMs: number,
  index: number,
  parts: number
): { start: string; end: string; durationMs: number } {
  const slice = Math.max(1, Math.floor(durationMs / Math.max(parts, 1)));
  const offset = slice * index;
  const startIso = addMs(start, offset);
  const endIso = addMs(start, offset + slice);
  return { start: startIso, end: endIso, durationMs: slice };
}

function addVerifyChildren(
  sink: SpanSink,
  run: Run,
  stage: Stage,
  parentId: string,
  window: { start: string; end: string | null; durationMs: number | null },
  nowMs: number
) {
  const attempts = stage.verifyAttempts ?? [];
  if (attempts.length === 0) return;

  const totalMs = window.durationMs ?? Math.max(1000, nowMs - new Date(window.start).getTime());
  const repairSlots = Math.max(0, attempts.length - 1);
  const parts = attempts.length + repairSlots;

  attempts.forEach((attempt, index) => {
    const slot = splitWindow(window.start, totalMs, index * 2, parts);
    const failed = attempt.checks.some(checkFailed);
    const last = index === attempts.length - 1;
    const open = stage.status === "running" && last;
    const attemptName = `factory.verify.attempt.${attempt.attempt}`;
    const attemptSpan = sink.add({
      name: attemptName,
      parent: parentId,
      kind: "INTERNAL",
      start: slot.start,
      end: open ? null : slot.end,
      durationMs: open ? Math.max(0, nowMs - new Date(slot.start).getTime()) : slot.durationMs,
      status: open ? { code: "UNSET" } : failed ? { code: "ERROR", message: "Checks failed" } : { code: "OK" },
      attributes: {
        "factory.verify.attempt": attempt.attempt,
        "factory.rules.version": run.rulesVersion,
      },
      events: failed
        ? [exceptionEvent(slot.end, "factory.verify.failed", `Attempt ${attempt.attempt} failed`)]
        : [],
    });

    const checkCount = attempt.checks.length || 1;
    attempt.checks.forEach((check, checkIndex) => {
      const checkSlot = splitWindow(slot.start, slot.durationMs, checkIndex, checkCount);
      const checkOpen = open && check.status === "skipped";
      const name = `factory.check.${CHECK_SPAN[check.name]}`;
      // Unique names if the same check runs on later attempts.
      const spanName = `${name}.attempt.${attempt.attempt}`;
      const failedCheck = checkFailed(check);
      sink.add({
        name: spanName,
        parent: attemptSpan.spanId,
        kind: "INTERNAL",
        start: checkSlot.start,
        end: checkOpen ? null : checkSlot.end,
        durationMs: checkOpen
          ? Math.max(0, nowMs - new Date(checkSlot.start).getTime())
          : checkSlot.durationMs,
        status: checkOpen
          ? { code: "UNSET" }
          : failedCheck
            ? { code: "ERROR", message: `${check.name} failed` }
            : { code: "OK" },
        attributes: {
          "factory.check.name": check.name,
          "factory.check.status": check.status,
          "factory.verify.attempt": attempt.attempt,
          "factory.rules.version": run.rulesVersion,
        },
        events: [
          ...findingEvents(check, checkSlot.end),
          ...(failedCheck
            ? [exceptionEvent(checkSlot.end, "factory.check.failed", `${check.name} failed`)]
            : []),
        ],
      });
    });

    if (!last && repairSlots > 0) {
      const repairSlot = splitWindow(window.start, totalMs, index * 2 + 1, parts);
      const repairName = `gen_ai.chat repair.${index + 1}`;
      sink.add({
        name: repairName,
        parent: parentId,
        kind: "CLIENT",
        start: repairSlot.start,
        end: repairSlot.end,
        durationMs: repairSlot.durationMs,
        status: { code: "OK" },
        attributes: {
          ...genAiAttributes(run, "repair", repairSlot.durationMs),
          "factory.repair.attempt": index + 1,
        },
      });
    }
  });
}

function previousRun(run: Run, siblings: Run[]): Run | undefined {
  const ordered = [...siblings].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const index = ordered.findIndex((item) => item.id === run.id);
  return index > 0 ? ordered[index - 1] : undefined;
}

export function buildTrace(run: Run, options: BuildTraceOptions = {}): Trace {
  const nowMs = options.nowMs ?? Date.now();
  const siblings = options.siblingRuns ?? [run];
  const traceId = traceIdForRun(run.id);
  const sink = new SpanSink(run.id, traceId);
  const requestId = requestIdFor(run);
  const startedStages = run.stages.filter((stage) => stage.status !== "pending");
  const firstStart = startedStages[0]?.startedAt ?? run.createdAt;
  const open = run.stages.some((stage) => stage.status === "running") ||
    ["clarifying", "planning", "generating", "verifying"].includes(run.status);
  const completedMs = run.stages
    .filter((item) => item.status === "done" || item.status === "failed" || item.status === "skipped")
    .reduce((sum, item) => sum + (item.durationSec ?? 0) * 1000, 0);
  const openFallbackMs = Math.max(1000, run.durationSec * 1000 - completedMs);

  let lastEnd = firstStart;
  for (const stage of run.stages) {
    if (stage.status === "pending") continue;
    const window = stageWindow(stage, lastEnd, nowMs, openFallbackMs);
    if (window.end) lastEnd = window.end;
    else lastEnd = addMs(window.start, window.durationMs ?? openFallbackMs);
  }

  const rootEnd = open ? null : lastEnd;
  const wallElapsed = Math.max(0, nowMs - new Date(firstStart).getTime());
  const recordedMs = run.durationSec > 0 ? run.durationSec * 1000 : 0;
  // Mock catalog dates are historical. Prefer the recorded duration when the
  // wall clock has moved far past a still-open run.
  const staleOpen = open && recordedMs > 0 && wallElapsed > recordedMs + 24 * 60 * 60 * 1000;
  const rootDuration = open
    ? staleOpen
      ? recordedMs
      : Math.max(recordedMs, wallElapsed)
    : recordedMs > 0
      ? recordedMs
      : durationBetween(firstStart, lastEnd);

  const prev = previousRun(run, siblings);
  const rootLinks = prev
    ? [
        {
          traceId: traceIdForRun(prev.id),
          spanId: spanIdFor(prev.id, "factory.run"),
          attributes: {
            "factory.link.kind": "previous_run",
            "factory.run.id": prev.id,
          },
        },
      ]
    : [];

  const root = sink.add({
    name: "factory.run",
    parent: null,
    kind: "SERVER",
    start: firstStart,
    end: rootEnd,
    durationMs: rootDuration,
    status: rootStatus(run),
    attributes: {
      "factory.request.id": requestId,
      "factory.run.id": run.id,
      "factory.run.status": run.status,
      "factory.plugin": run.plugin,
      "factory.model": run.model,
      "factory.instruction.version": run.promptVersion,
      "factory.rules.version": run.rulesVersion,
      "factory.spec.version": run.governingSpecVersion ?? "",
      "factory.living_spec.id": run.basedOnArticleId ?? "",
      "factory.living_spec.version": run.basedOnArticleVersion ?? "",
      "factory.commit.sha": run.commitSha ?? "",
      "factory.cost.usd": run.costUsd,
      "factory.repair.attempts": run.repairAttempts,
      "enduser.id": run.requester.name,
      "enduser.role": run.requester.role,
    },
    events: [
      {
        name: "factory.run.started",
        timestamp: firstStart,
        attributes: { "factory.run.id": run.id },
      },
    ],
    links: rootLinks,
  });

  let cursor = firstStart;
  for (const stage of run.stages) {
    if (stage.status === "pending") continue;
    const window = stageWindow(stage, cursor, nowMs, openFallbackMs);
    const failed = stage.status === "failed";
    const stageName = `factory.stage.${stage.key}`;
    const stageSpan = sink.add({
      name: stageName,
      parent: root.spanId,
      kind: "INTERNAL",
      start: window.start,
      end: window.end,
      durationMs: window.durationMs,
      status: stageStatus(stage),
      attributes: {
        "factory.stage": stage.key,
        "factory.stage.status": stage.status,
        "factory.run.id": run.id,
      },
      events: [
        ...eventsFromLogs(stage.logs, window.start, failed),
        ...(failed
          ? [exceptionEvent(window.end ?? window.start, "factory.stage.failed", `${stage.key} failed`)]
          : []),
      ],
    });

    const llm = LLM_STAGES[stage.key];
    if (llm && (stage.status === "done" || stage.status === "running" || stage.status === "failed")) {
      const llmMs = Math.max(1, Math.floor((window.durationMs ?? 1000) * 0.85));
      const llmEnd = window.open ? null : addMs(window.start, llmMs);
      sink.add({
        name: `gen_ai.chat ${llm}`,
        parent: stageSpan.spanId,
        kind: "CLIENT",
        start: window.start,
        end: llmEnd,
        durationMs: window.open ? window.durationMs : llmMs,
        status: failed ? { code: "ERROR", message: `${llm} failed` } : stage.status === "running" ? { code: "UNSET" } : { code: "OK" },
        attributes: genAiAttributes(run, llm, llmMs),
        events: failed
          ? [exceptionEvent(llmEnd ?? window.start, "gen_ai.error", stage.logs.at(-1) ?? `${llm} failed`)]
          : [],
      });
    }

    if (stage.key === "clarify" && stage.status === "running") {
      sink.add({
        name: "factory.human.wait",
        parent: stageSpan.spanId,
        kind: "INTERNAL",
        start: window.start,
        end: null,
        durationMs: window.durationMs,
        status: { code: "UNSET" },
        attributes: {
          "factory.wait.reason": "requester_answers",
        },
      });
    }

    if (stage.key === "plan" && run.status === "awaiting_plan") {
      sink.add({
        name: "factory.human.wait",
        parent: stageSpan.spanId,
        kind: "INTERNAL",
        start: window.start,
        end: null,
        durationMs: window.durationMs,
        status: { code: "UNSET" },
        attributes: {
          "factory.wait.reason": "plan_approval",
        },
      });
    }

    if (stage.key === "generate" && (stage.diffs?.length || stage.status === "done")) {
      const patchMs = Math.max(1, Math.floor((window.durationMs ?? 1000) * 0.2));
      const patchStart = addMs(window.start, Math.max(0, (window.durationMs ?? patchMs) - patchMs));
      sink.add({
        name: "factory.repo.patch",
        parent: stageSpan.spanId,
        kind: "INTERNAL",
        start: patchStart,
        end: window.end,
        durationMs: patchMs,
        status: failed ? { code: "ERROR" } : { code: "OK" },
        attributes: {
          "factory.patch.files": stage.diffs?.length ?? 0,
          "code.function.name": "apply_patch",
        },
      });
    }

    if (stage.key === "verify") {
      addVerifyChildren(sink, run, stage, stageSpan.spanId, window, nowMs);
    }

    if (window.end) cursor = window.end;
  }

  return {
    traceId,
    traceparent: formatTraceparent(traceId, root.spanId),
    runId: run.id,
    requestId,
    name: run.title,
    startTime: firstStart,
    endTime: rootEnd,
    durationMs: rootDuration,
    status: root.status,
    rootSpanId: root.spanId,
    resource: {
      attributes: {
        "service.name": TRACE_SERVICE.name,
        "service.namespace": TRACE_SERVICE.namespace,
        "service.version": TRACE_SERVICE.version,
        "deployment.environment": TRACE_SERVICE.environment,
        "telemetry.sdk.name": "plugin-factory-tracer",
        "telemetry.sdk.language": "webjs",
      },
    },
    spans: sink.spans,
  };
}

export function hasFactoryRun(run: Run): boolean {
  if (["draft", "ready"].includes(run.status)) return false;
  return run.stages.some((stage) => stage.status !== "pending");
}

export function buildTraces(runs: Run[], nowMs = Date.now()): Trace[] {
  return runs
    .filter(hasFactoryRun)
    .map((run) =>
      buildTrace(run, {
        siblingRuns: runsForRequest(runs, requestIdFor(run)),
        nowMs,
      })
    )
    .sort((a, b) => b.startTime.localeCompare(a.startTime));
}

export function findTrace(traces: Trace[], id: string): Trace | undefined {
  const needle = id.trim().toLowerCase();
  return traces.find(
    (trace) =>
      trace.traceId === needle ||
      trace.runId === id ||
      trace.traceparent === needle ||
      parseTraceparent(id)?.traceId === trace.traceId
  );
}

export function flattenSpanTree(spans: Span[]): SpanNode[] {
  const byParent = new Map<string | null, Span[]>();
  for (const span of spans) {
    const list = byParent.get(span.parentSpanId) ?? [];
    list.push(span);
    byParent.set(span.parentSpanId, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.startTime.localeCompare(b.startTime) || a.name.localeCompare(b.name));
  }

  const nodes: SpanNode[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const span of byParent.get(parent) ?? []) {
      nodes.push({ span, depth });
      walk(span.spanId, depth + 1);
    }
  };
  walk(null, 0);
  return nodes;
}

export function correlatedLogs(trace: Trace): CorrelatedLog[] {
  const logs: CorrelatedLog[] = [];
  for (const span of trace.spans) {
    for (const event of span.events) {
      if (event.name !== "log") continue;
      const body = String(event.attributes["log.body"] ?? "");
      const severity = (event.attributes["log.severity"] as LogSeverity) ?? "INFO";
      logs.push({
        timestamp: event.timestamp,
        severity,
        body,
        traceId: trace.traceId,
        spanId: span.spanId,
        attributes: {
          "factory.span.name": span.name,
        },
      });
    }
  }
  return logs.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

function otlpValue(value: AttributeValue) {
  if (typeof value === "boolean") return { boolValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value) ? { intValue: String(value) } : { doubleValue: value };
  }
  return { stringValue: value };
}

function otlpAttributes(attributes: Record<string, AttributeValue>) {
  return Object.entries(attributes).map(([key, value]) => ({
    key,
    value: otlpValue(value),
  }));
}

function unixNano(iso: string | null): string {
  if (!iso) return "0";
  return `${BigInt(new Date(iso).getTime()) * 1_000_000n}`;
}

const KIND_OTLP: Record<SpanKind, number> = {
  INTERNAL: 1,
  SERVER: 2,
  CLIENT: 3,
  PRODUCER: 4,
  CONSUMER: 5,
};

const STATUS_OTLP: Record<SpanStatus["code"], number> = {
  UNSET: 0,
  OK: 1,
  ERROR: 2,
};

/** OTLP/JSON export for one trace, matching the OpenTelemetry protocol. */
export function toOtlpJson(trace: Trace) {
  return {
    resourceSpans: [
      {
        resource: { attributes: otlpAttributes(trace.resource.attributes) },
        scopeSpans: [
          {
            scope: { name: "plugin-factory.tracer", version: TRACE_SERVICE.version },
            spans: trace.spans.map((span) => ({
              traceId: span.traceId,
              spanId: span.spanId,
              parentSpanId: span.parentSpanId ?? undefined,
              name: span.name,
              kind: KIND_OTLP[span.kind],
              startTimeUnixNano: unixNano(span.startTime),
              endTimeUnixNano: unixNano(span.endTime),
              attributes: otlpAttributes(span.attributes),
              events: span.events.map((event) => ({
                name: event.name,
                timeUnixNano: unixNano(event.timestamp),
                attributes: otlpAttributes(event.attributes),
              })),
              links: span.links.map((link) => ({
                traceId: link.traceId,
                spanId: link.spanId,
                attributes: otlpAttributes(link.attributes),
              })),
              status: {
                code: STATUS_OTLP[span.status.code],
                message: span.status.message,
              },
            })),
          },
        ],
      },
    ],
  };
}

export function formatDurationMs(ms: number | null | undefined): string {
  if (ms == null) return "—";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const sec = ms / 1000;
  if (sec < 60) return `${sec < 10 ? sec.toFixed(1) : Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return s ? `${m}m ${s}s` : `${m}m`;
}
