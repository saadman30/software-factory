import type { Run } from "./types";

export function requestIdFor(run: Run): string {
  return run.specId ?? run.requestId ?? run.id;
}

export function runsForRequest(runs: Run[], requestId: string): Run[] {
  return runs
    .filter((run) => requestIdFor(run) === requestId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function latestRun(runs: Run[]): Run | undefined {
  if (runs.length === 0) return undefined;
  return [...runs].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

export function runNumber(runs: Run[], runId: string): number {
  const ordered = [...runs].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const index = ordered.findIndex((run) => run.id === runId);
  return index === -1 ? ordered.length : index + 1;
}

export interface RequestGroup {
  requestId: string;
  runs: Run[];
  latest: Run;
}

export function groupRequests(runs: Run[]): RequestGroup[] {
  const byRequest = new Map<string, Run[]>();
  for (const run of runs) {
    const key = requestIdFor(run);
    const list = byRequest.get(key) ?? [];
    list.push(run);
    byRequest.set(key, list);
  }

  return [...byRequest.entries()]
    .map(([requestId, groupRuns]) => {
      const ordered = [...groupRuns].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt)
      );
      return {
        requestId,
        runs: ordered,
        latest: latestRun(ordered) ?? ordered[0],
      };
    })
    .sort((a, b) => b.latest.createdAt.localeCompare(a.latest.createdAt));
}
