import { describe, expect, it } from "vitest";
import { getRun, getRuns } from "./data";
import {
  buildTrace,
  buildTraces,
  correlatedLogs,
  findTrace,
  flattenSpanTree,
  formatTraceparent,
  parseTraceparent,
  spanIdFor,
  toOtlpJson,
  traceIdForRun,
} from "./trace";

const NOW = Date.parse("2026-03-16T12:00:00Z");

describe("trace identity", () => {
  it("issues W3C trace and span IDs", () => {
    const traceId = traceIdForRun("run-001");
    const spanId = spanIdFor("run-001", "factory.run");
    expect(traceId).toMatch(/^[0-9a-f]{32}$/);
    expect(spanId).toMatch(/^[0-9a-f]{16}$/);
    expect(traceId).not.toBe("0".repeat(32));
    expect(spanId).not.toBe("0".repeat(16));
    expect(traceIdForRun("run-001")).toBe(traceId);
  });

  it("round-trips W3C traceparent", () => {
    const header = formatTraceparent(traceIdForRun("run-001"), spanIdFor("run-001", "factory.run"));
    expect(header).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
    expect(parseTraceparent(header)?.traceId).toBe(traceIdForRun("run-001"));
    expect(parseTraceparent("not-a-header")).toBeNull();
  });
});

describe("buildTrace", () => {
  it("records a successful run as a parent-child span tree", () => {
    const run = getRun("run-001");
    expect(run).toBeDefined();
    const trace = buildTrace(run!, { nowMs: NOW });
    const names = trace.spans.map((span) => span.name);

    expect(trace.status.code).toBe("OK");
    expect(trace.spans[0]?.name).toBe("factory.run");
    expect(trace.spans[0]?.kind).toBe("SERVER");
    expect(names).toContain("factory.stage.intake");
    expect(names).toContain("gen_ai.chat clarifier");
    expect(names).toContain("gen_ai.chat planner");
    expect(names).toContain("gen_ai.chat generator");
    expect(names).toContain("factory.check.phpcs.attempt.1");
    expect(names).toContain("factory.repo.patch");

    const generate = trace.spans.find((span) => span.name === "gen_ai.chat generator");
    expect(generate?.kind).toBe("CLIENT");
    expect(generate?.attributes["gen_ai.request.model"]).toBe("claude-sonnet-4");
    expect(generate?.attributes["gen_ai.usage.input_tokens"]).toBeGreaterThan(0);

    const tree = flattenSpanTree(trace.spans);
    expect(tree[0]?.depth).toBe(0);
    expect(tree.some((node) => node.depth >= 2)).toBe(true);
  });

  it("nests repair attempts on a run that passed after retries", () => {
    const run = getRun("run-002");
    const trace = buildTrace(run!, { nowMs: NOW });
    const names = trace.spans.map((span) => span.name);
    expect(names).toContain("factory.verify.attempt.1");
    expect(names).toContain("gen_ai.chat repair.1");
    expect(names).toContain("factory.verify.attempt.3");
    expect(trace.spans.find((span) => span.name === "factory.check.phpcs.attempt.1")?.status.code).toBe(
      "ERROR"
    );
  });

  it("marks failed checks and generate errors", () => {
    const failed = buildTrace(getRun("run-014")!, { nowMs: NOW });
    expect(failed.status.code).toBe("ERROR");
    expect(failed.spans.find((span) => span.name === "factory.stage.generate")?.status.code).toBe(
      "ERROR"
    );
    expect(
      failed.spans
        .find((span) => span.name === "gen_ai.chat generator")
        ?.events.some((event) => event.name === "exception")
    ).toBe(true);
  });

  it("keeps in-flight and waiting runs open", () => {
    const generating = buildTrace(getRun("run-006")!, { nowMs: NOW });
    expect(generating.endTime).toBeNull();
    expect(generating.spans.find((span) => span.name === "factory.stage.generate")?.endTime).toBeNull();
    expect(generating.durationMs).toBe(180_000);
    expect(generating.durationMs).toBeLessThan(24 * 60 * 60 * 1000);

    const clarifying = buildTrace(getRun("run-007")!, { nowMs: NOW });
    expect(clarifying.spans.some((span) => span.name === "factory.human.wait")).toBe(true);
  });

  it("links a later factory run to the previous trace", () => {
    const traces = buildTraces(getRuns(), NOW);
    const later = findTrace(traces, "run-002");
    const earlier = findTrace(traces, "run-002a");
    expect(later?.spans[0]?.links[0]?.traceId).toBe(earlier?.traceId);
    expect(later?.spans[0]?.links[0]?.attributes["factory.link.kind"]).toBe("previous_run");
  });

  it("correlates stage logs to span IDs and exports OTLP JSON", () => {
    const trace = buildTrace(getRun("run-001")!, { nowMs: NOW });
    const logs = correlatedLogs(trace);
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0]?.traceId).toBe(trace.traceId);
    expect(logs[0]?.spanId).toMatch(/^[0-9a-f]{16}$/);

    const otlp = toOtlpJson(trace);
    expect(otlp.resourceSpans[0]?.scopeSpans[0]?.spans.length).toBe(trace.spans.length);
    expect(otlp.resourceSpans[0]?.resource.attributes[0]?.key).toBe("service.name");
  });
});
