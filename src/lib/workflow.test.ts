import { describe, expect, it } from "vitest";
import { getRuns, getSpecs } from "./data";
import { applyWorkflowStatus, canRequestFactoryRun, isListedRequirement } from "./workflow";

describe("requirement workflow", () => {
  it("keeps every requirement listable", () => {
    expect(getSpecs().every(isListedRequirement)).toBe(true);
  });

  it("marks a requirement merged after its factory run merges", () => {
    const spec = getSpecs().find((item) => item.id === "spec-011-view");
    expect(spec).toBeDefined();
    const next = applyWorkflowStatus(spec!, getRuns());
    expect(next.status).toBe("merged");
  });

  it("keeps a failed factory run on the requirement as in the factory", () => {
    const spec = getSpecs().find((item) => item.id === "spec-014-close-date");
    expect(spec).toBeDefined();
    const next = applyWorkflowStatus({ ...spec!, status: "in_factory" }, getRuns());
    expect(next.status).toBe("in_factory");
    expect(canRequestFactoryRun(next, getRuns())).toBe(true);
  });
});
