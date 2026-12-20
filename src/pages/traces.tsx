import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Link } from "@/components/atoms/link";
import { Activity, ArrowRight, Search } from "lucide-react";
import { Input } from "@/components/atoms/ui/input";
import { Button } from "@/components/atoms/ui/button";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptySearchArt } from "@/components/atoms/illustrations";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { RelativeTime } from "@/components/atoms/relative-time";
import { useRuns } from "@/providers/runs-provider";
import { formatCount } from "@/lib/format";
import { formatDurationMs } from "@/lib/trace";
import type { SpanStatusCode, Trace } from "@/lib/types";
import { SpanStatusBadge } from "@/components/molecules/span-status-badge";
import { cn } from "@/lib/utils";

const filters: Array<SpanStatusCode | "all"> = ["all", "ERROR", "UNSET", "OK"];

const filterLabel: Record<SpanStatusCode | "all", string> = {
  all: "All",
  ERROR: "Errors",
  UNSET: "In progress",
  OK: "OK",
};

function isFilter(value: string | null): value is SpanStatusCode | "all" {
  return value === "all" || value === "ERROR" || value === "UNSET" || value === "OK";
}

export function TracesPage() {
  const { getTraces } = useRuns();
  const traces = getTraces();
  const [searchParams, setSearchParams] = useSearchParams();
  const filterParam = searchParams.get("filter");
  const filter: SpanStatusCode | "all" = isFilter(filterParam) ? filterParam : "all";
  const [search, setSearch] = useState(searchParams.get("q") ?? "");

  const counts = useMemo(() => {
    const next = { all: traces.length, ERROR: 0, UNSET: 0, OK: 0 };
    for (const trace of traces) next[trace.status.code] += 1;
    return next;
  }, [traces]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return traces.filter((trace) => {
      if (filter !== "all" && trace.status.code !== filter) return false;
      if (!q) return true;
      return [trace.name, trace.traceId, trace.runId, trace.requestId, trace.traceparent]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [traces, search, filter]);

  function setFilter(next: SpanStatusCode | "all") {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") params.delete("filter");
    else params.set("filter", next);
    setSearchParams(params, { replace: true });
  }

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Factory setup"
          title="Traces"
          description="Follow one factory run as an OpenTelemetry trace: stages, model calls, checks, and repairs."
          icon={<Activity className="size-5" aria-hidden="true" />}
        />
      }
    >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by title, trace ID, run ID, or traceparent…"
                className="h-10 pl-9"
                aria-label="Search traces"
                autoComplete="off"
              />
            </div>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {filtered.length} of {traces.length} traces
            </p>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter traces">
            {filters.map((key) => {
              const selected = filter === key;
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
                  {filterLabel[key]}
                  <span className={cn("tabular-nums", selected ? "opacity-90" : "text-muted-foreground")}>
                    {counts[key]}
                  </span>
                </button>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              illustration={<EmptySearchArt />}
              title="No traces match this view"
              description="Try a trace ID, run ID, or a different status filter."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setFilter("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2.5">
              {filtered.map((trace) => (
                <li key={trace.traceId}>
                  <TraceRow trace={trace} />
                </li>
              ))}
            </ul>
          )}
        </div>
    </PageTemplate>
  );
}

function TraceRow({ trace }: { trace: Trace }) {
  const errors = trace.spans.filter((span) => span.status.code === "ERROR").length;
  return (
    <Link
      href={`/traces/${trace.traceId}`}
      className="surface-card hover-surface block p-4 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight">{trace.name}</h2>
            <SpanStatusBadge status={trace.status.code} />
          </div>
          <p className="font-mono text-xs break-all text-muted-foreground">{trace.traceId}</p>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{trace.spans.length} spans</span>
            <span>{formatDurationMs(trace.durationMs)}</span>
            <span>{formatCount(errors, "error")}</span>
            <span>run {trace.runId}</span>
            <RelativeTime iso={trace.startTime} />
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
          Open trace
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
