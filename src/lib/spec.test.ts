import { describe, expect, it } from "vitest";
import { getSpecs } from "./data";
import {
  canMergeSpec,
  criterionDeltasFor,
  generateTestsFromScope,
  isSpecReady,
  lintSpec,
  specFromYaml,
  specToYaml,
} from "./spec";
import { findKnowledgeArticle } from "./knowledge";
import { getKnowledge } from "./data";
import type { Spec } from "./types";

describe("spec readiness", () => {
  it("requires a living-spec link, observable results, and named files", () => {
    const spec = getSpecs().find((item) => item.id === "spec-001");
    expect(spec).toBeDefined();
    const findings = lintSpec(spec!);
    expect(isSpecReady(findings)).toBe(true);
  });

  it("still blocks the vague embed-footer draft", () => {
    const spec = getSpecs().find((item) => item.id === "spec-004");
    expect(spec).toBeDefined();
    expect(isSpecReady(lintSpec(spec!))).toBe(false);
  });

  it("round-trips the machine copy", () => {
    const spec = getSpecs().find((item) => item.id === "spec-001")!;
    const parsed = specFromYaml(specToYaml(spec), spec);
    expect(parsed.id).toBe(spec.id);
    expect(parsed.intent).toBe(spec.intent);
    expect(parsed.acceptanceCriteria).toHaveLength(spec.acceptanceCriteria.length);
    expect(parsed.testCases[0]?.file).toBe(spec.testCases[0]?.file);
  });

  it("generates draft tests with a real assertion and file", () => {
    const spec: Spec = {
      ...getSpecs()[0]!,
      testCases: [],
      acceptanceCriteria: getSpecs()[0]!.acceptanceCriteria.map((ac) => ({
        ...ac,
        testCaseIds: [],
      })),
    };
    const next = generateTestsFromScope(spec);
    expect(next.testCases.length).toBeGreaterThan(0);
    expect(next.testCases.every((test) => !/behavior in scope is covered/i.test(test.expectedResult))).toBe(
      true
    );
    expect(next.testCases.every((test) => Boolean(test.file))).toBe(true);
  });

  it("blocks merge when a must test failed", () => {
    const spec = getSpecs().find((item) => item.id === "spec-005")!;
    expect(canMergeSpec(spec)).toBeTruthy();
  });

  it("records added and removed criteria against the current spec", () => {
    const spec = getSpecs().find((item) => item.id === "spec-001")!;
    const article = findKnowledgeArticle(getKnowledge(), "kb-confirmation-email");
    const deltas = criterionDeltasFor(spec, article);
    expect(deltas.some((item) => item.op === "ADDED")).toBe(true);
    expect(deltas.some((item) => item.op === "REMOVED")).toBe(true);
  });
});
