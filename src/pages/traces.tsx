import { useMemo } from "react";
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
import { FilterChips } from "@/components/molecules/filter-chips";
import { LockedPage } from "@/components/molecules/locked-page";
import { PluginScope } from "@/components/molecules/plugin-scope";
import { useFactory } from "@/providers/factory-provider";
import { canSeeNavItem } from "@/lib/nav";

const filters: Array<SpanStatusCode | "all"> = ["all", "ERROR", "UNSET", "OK"];

const filterLabel: Record<SpanStatusCode | "all", string> = {
  all: "All",
  ERROR: "Failed",
  UNSET: "Running",
  OK: "Passed",
};

function isFilter(value: string | null): value is SpanStatusCode | "all" {
  return value === "all" || value === "ERROR" || value === "UNSET" || value === "OK";
}

export function TracesPage() {
  const { can } = useFactory();
  if (!canSeeNavItem("/traces", can)) {
    return (
      <LockedPage
        title="Traces are locked"
        reason="Factory traces need a review, queue, or engineering role."
      />
    );
  }
  return (
    <PluginScope title="Traces">
      <TracesBody />
    </PluginScope>
  );
}

function TracesBody() {
  const { getTraces } = useRuns();
  const traces = getTraces();
  const [searchParams, setSearchParams] = useSearchParams();
  const filterParam = searchParams.get("filter");
  const filter: SpanStatusCode | "all" = isFilter(filterParam) ? filterParam : "all";
  const search = searchParams.get("q") ?? "";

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

  function patch(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    setSearchParams(params, { replace: true });
  }

  function setFilter(next: SpanStatusCode | "all") {
    patch({ filter: next === "all" ? null : next });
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
                onChange={(e) => patch({ q: e.target.value || null })}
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

          <FilterChips
            label="Filter traces"
            value={filter}
            onChange={setFilter}
            items={filters.map((key) => ({
              value: key,
              label: filterLabel[key],
              count: counts[key],
            }))}
          />

          {filtered.length === 0 ? (
            <EmptyState
              illustration={<EmptySearchArt />}
              title="No traces match this view"
              description="Try a trace ID, run ID, or a different status filter."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    patch({ q: null, filter: null });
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
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{trace.spans.length} spans</span>
            <span>{formatDurationMs(trace.durationMs)}</span>
            <span>{formatCount(errors, "failed check")}</span>
            <span>Request {trace.runId}</span>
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
