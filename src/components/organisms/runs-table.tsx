import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Link } from "@/components/atoms/link";
import { ArrowRight, Search } from "lucide-react";
import { Input } from "@/components/atoms/ui/input";
import { Button } from "@/components/atoms/ui/button";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptyInboxArt, EmptySearchArt } from "@/components/atoms/illustrations";
import { StatusBadge } from "@/components/molecules/status-badge";
import { RoleBadge } from "@/components/molecules/role-badge";
import { PersonAvatar } from "@/components/atoms/person-avatar";
import { IconTile } from "@/components/atoms/icon-tile";
import { bucketLabel, runBucket, runStatusCopy, stageCopy, type RunBucket } from "@/lib/copy";
import { RelativeTime } from "@/components/atoms/relative-time";
import { groupRequests, type RequestGroup } from "@/lib/requests";
import { bucketIcon, runStatusIcon, runToneRail, runToneTile, stageIcon } from "@/lib/visuals";
import { useRuns } from "@/providers/runs-provider";
import { RunHistoryDots } from "@/components/organisms/run-history";
import { cn } from "@/lib/utils";

const filters: Array<RunBucket | "all"> = [
  "all",
  "needs_you",
  "in_progress",
  "failed",
  "done",
];

type RequestFilter = RunBucket | "all" | "drafts";

function isFilter(value: string | null): value is RequestFilter {
  return (
    value === "all" ||
    value === "needs_you" ||
    value === "in_progress" ||
    value === "failed" ||
    value === "done" ||
    value === "drafts"
  );
}

export function RunsTable() {
  const { runs } = useRuns();
  const requests = useMemo(() => groupRequests(runs), [runs]);
  const [searchParams, setSearchParams] = useSearchParams();
  const filterParam = searchParams.get("filter");
  const filter: RequestFilter = isFilter(filterParam) ? filterParam : "all";
  const [search, setSearch] = useState(searchParams.get("q") ?? "");

  const counts = useMemo(() => {
    const next = { all: requests.length, needs_you: 0, in_progress: 0, failed: 0, done: 0 };
    for (const request of requests) next[runBucket(request.latest.status)] += 1;
    return next;
  }, [requests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((request) => {
      const run = request.latest;
      if (filter === "drafts" && run.status !== "draft" && run.status !== "ready") {
        return false;
      }
      if (filter !== "all" && filter !== "drafts" && runBucket(run.status) !== filter) {
        return false;
      }
      if (!q) return true;
      return [run.title, run.requester.name, run.spec, runStatusCopy[run.status].label]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [requests, search, filter]);

  function setFilter(next: RequestFilter) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") params.delete("filter");
    else params.set("filter", next);
    setSearchParams(params, { replace: true });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, person, or description…"
            className="h-10 pl-9"
            aria-label="Search requests"
            autoComplete="off"
          />
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {filter === "drafts"
            ? `${filtered.length} draft${filtered.length === 1 ? "" : "s"}`
            : `${filtered.length} of ${requests.length} requests`}
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter requests">
        {filters.map((key) => {
          const selected = filter === key;
          const Icon = bucketIcon[key];
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setFilter(key)}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm transition-colors",
                selected
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-foreground hover:bg-muted"
              )}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              {bucketLabel[key]}
              <span className={cn("tabular-nums", selected ? "opacity-90" : "text-muted-foreground")}>
                {counts[key]}
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          illustration={requests.length === 0 ? <EmptyInboxArt /> : <EmptySearchArt />}
          title={requests.length === 0 ? "No requests yet" : "No requests match this view"}
          description={
            requests.length === 0
              ? "Describe a FormFlow change in plain language. The factory will take it from there."
              : "Try a different search or filter, or clear the current view to see every request."
          }
          action={
            requests.length === 0 ? (
              <Button nativeButton={false} render={<Link href="/new" />}>
                Describe a change
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setFilter("all");
                }}
              >
                Clear filters
              </Button>
            )
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {filtered.map((request) => (
            <li key={request.requestId}>
              <RequestRow request={request} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RequestRow({ request }: { request: RequestGroup }) {
  const run = request.latest;
  const copy = runStatusCopy[run.status];
  const StatusIcon = runStatusIcon[run.status];
  const StageIcon = stageIcon[run.currentStage];

  return (
    <Link
      href={`/runs/${run.id}`}
      className="surface-card hover-surface relative block overflow-hidden p-4 pl-5 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span
        className={cn("absolute inset-y-0 left-0 w-1", runToneRail(copy.tone))}
        aria-hidden="true"
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 gap-3">
          <IconTile tone={runToneTile(copy.tone)} className="mt-0.5">
            <StatusIcon className="size-4" aria-hidden="true" />
          </IconTile>
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight">{run.title}</h2>
              <StatusBadge status={run.status} />
            </div>
            <p className="text-sm text-foreground/80">{copy.next}</p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <PersonAvatar name={run.requester.name} />
              <span>{run.requester.name}</span>
              <RoleBadge role={run.requester.role} />
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <StageIcon className="size-3" aria-hidden="true" />
                {run.status === "draft" || run.status === "ready"
                  ? "Requirements"
                  : stageCopy[run.currentStage].label}
              </span>
              <span aria-hidden="true">·</span>
              <RelativeTime iso={run.createdAt} />
              {request.runs.length > 1 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <RunHistoryDots runs={request.runs} />
                </>
              ) : null}
            </div>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
          Open request
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
