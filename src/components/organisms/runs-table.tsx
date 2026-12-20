import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Link } from "@/components/atoms/link";
import { Search } from "lucide-react";
import { Input } from "@/components/atoms/ui/input";
import { Button } from "@/components/atoms/ui/button";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptyInboxArt, EmptySearchArt } from "@/components/atoms/illustrations";
import { StatusBadge } from "@/components/molecules/status-badge";
import { FilterChips } from "@/components/molecules/filter-chips";
import { bucketLabel, runBucket, runStatusCopy, stageCopy, type RunBucket } from "@/lib/copy";
import { RelativeTime } from "@/components/atoms/relative-time";
import { groupRequests } from "@/lib/requests";
import { bucketIcon } from "@/lib/visuals";
import { useRuns } from "@/providers/runs-provider";
import { useFactory } from "@/providers/factory-provider";
import { buildRunOps, slaLabel, slaRemainingHours } from "@/lib/ops";
import { requestHref } from "@/lib/paths";
import { cn } from "@/lib/utils";

const views = [
  { value: "needs_review", label: "Needs my review" },
  { value: "high_risk", label: "High risk" },
  { value: "late", label: "Late SLA" },
  { value: "failed", label: "Failed checks" },
  { value: "watching", label: "Watching" },
] as const;

const filters: Array<RunBucket | "all" | "drafts"> = [
  "all",
  "needs_you",
  "in_progress",
  "failed",
  "done",
  "drafts",
];

type RequestFilter = RunBucket | "all" | "drafts";
type SavedView = (typeof views)[number]["value"] | "";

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
  const { runs, getKnowledgeForRequest, getKnowledgeArticle } = useRuns();
  const { watchedIds, currentUser } = useFactory();
  const requests = useMemo(() => groupRequests(runs), [runs]);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const filterParam = searchParams.get("filter");
  const filter: RequestFilter = isFilter(filterParam) ? filterParam : "all";
  const view = (searchParams.get("view") ?? "") as SavedView;
  const search = searchParams.get("q") ?? "";
  const [activeId, setActiveId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const next = { all: requests.length, needs_you: 0, in_progress: 0, failed: 0, done: 0, drafts: 0 };
    for (const request of requests) {
      next[runBucket(request.latest.status)] += 1;
      if (request.latest.status === "draft" || request.latest.status === "ready") next.drafts += 1;
    }
    return next;
  }, [requests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((request) => {
      const run = request.latest;
      const ops = buildRunOps(run, runs, runs);
      if (filter === "drafts" && run.status !== "draft" && run.status !== "ready") return false;
      if (filter !== "all" && filter !== "drafts" && runBucket(run.status) !== filter) return false;
      if (view === "needs_review" && !["passed", "needs_human", "awaiting_plan"].includes(run.status)) {
        return false;
      }
      if (view === "high_risk" && ops.risk !== "high") return false;
      if (view === "late" && slaRemainingHours(run, ops.slaHours) >= 0) return false;
      if (view === "failed" && run.status !== "failed") return false;
      if (view === "watching" && !watchedIds.includes(request.requestId)) return false;
      if (!q) return true;
      const knowledgeSpec = getKnowledgeForRequest(request.requestId);
      const livingTitle = knowledgeSpec
        ? getKnowledgeArticle(knowledgeSpec.articleId)?.title
        : undefined;
      return [run.title, run.requester.name, run.spec, runStatusCopy[run.status].label, livingTitle]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [filter, getKnowledgeArticle, getKnowledgeForRequest, requests, runs, search, view, watchedIds]);

  function patch(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    setSearchParams(params, { replace: true });
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (filtered.length === 0) return;
      const index = Math.max(0, filtered.findIndex((item) => item.latest.id === activeId));
      if (event.key === "j" || event.key === "ArrowDown") {
        event.preventDefault();
        setActiveId(filtered[Math.min(filtered.length - 1, index + 1)]!.latest.id);
      }
      if (event.key === "k" || event.key === "ArrowUp") {
        event.preventDefault();
        setActiveId(filtered[Math.max(0, index - 1)]!.latest.id);
      }
      if (event.key === "Enter" && activeId) {
        navigate(requestHref(activeId));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeId, filtered, navigate]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={search}
            onChange={(event) => patch({ q: event.target.value || null })}
            placeholder="Search by title, person, current spec, or description…"
            className="h-10 pl-9"
            aria-label="Search requests"
            autoComplete="off"
          />
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {filtered.length} of {requests.length} requests
        </p>
      </div>

      <FilterChips
        label="Filter requests"
        value={filter}
        onChange={(next) => patch({ filter: next === "all" ? null : next, view: null })}
        items={filters.map((key) => ({
          value: key,
          label: key === "drafts" ? "Drafts" : bucketLabel[key],
          count: counts[key],
          icon: (() => {
            const Icon = key === "drafts" ? bucketIcon.needs_you : bucketIcon[key];
            return <Icon className="size-3.5" aria-hidden="true" />;
          })(),
        }))}
      />

      <FilterChips
        label="Saved views"
        value={view || "none"}
        onChange={(next) => patch({ view: next === "none" ? null : next })}
        items={[
          { value: "none", label: "No saved view" },
          ...views.map((item) => ({ value: item.value, label: item.label })),
        ]}
      />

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
                onClick={() => patch({ q: null, filter: null, view: null })}
              >
                Clear filters
              </Button>
            )
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Request</th>
                <th className="px-3 py-2 font-medium">Changes</th>
                <th className="px-3 py-2 font-medium">Next action</th>
                <th className="px-3 py-2 font-medium">Owner</th>
                <th className="px-3 py-2 font-medium">Risk</th>
                <th className="px-3 py-2 font-medium">SLA</th>
                <th className="px-3 py-2 font-medium">Stage</th>
                <th className="px-3 py-2 font-medium">Age</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((request) => {
                const run = request.latest;
                const ops = buildRunOps(run, runs, runs);
                const selected = activeId === run.id;
                const knowledgeSpec = getKnowledgeForRequest(request.requestId);
                const livingSpec = knowledgeSpec
                  ? getKnowledgeArticle(knowledgeSpec.articleId)
                  : undefined;
                return (
                  <tr
                    key={request.requestId}
                    className={cn("border-t border-border", selected && "bg-muted/50")}
                  >
                    <td className="px-3 py-2">
                      <Link
                        href={requestHref(run.id)}
                        className="font-medium hover:underline"
                        onFocus={() => setActiveId(run.id)}
                      >
                        {run.title}
                      </Link>
                      <div className="mt-1">
                        <StatusBadge status={run.status} />
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      {livingSpec ? (
                        <Link
                          href={`/knowledge/${livingSpec.id}?from=${request.requestId}`}
                          className="text-sm text-primary hover:underline"
                        >
                          {livingSpec.title}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">New capability</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{runStatusCopy[run.status].next}</td>
                    <td className="px-3 py-2">{ops.owner}</td>
                    <td className="px-3 py-2 capitalize">{ops.risk}</td>
                    <td className="px-3 py-2">{slaLabel(run, ops.slaHours)}</td>
                    <td className="px-3 py-2">{stageCopy[run.currentStage].short}</td>
                    <td className="px-3 py-2">
                      <RelativeTime iso={run.createdAt} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
            Signed in as {currentUser.name}. Use j/k or arrow keys, then Enter to open.
          </p>
        </div>
      )}
    </div>
  );
}
