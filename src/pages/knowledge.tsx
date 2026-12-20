import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { Link } from "@/components/atoms/link";
import { BookOpen, Library, Search } from "lucide-react";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptySearchArt } from "@/components/atoms/illustrations";
import { Input } from "@/components/atoms/ui/input";
import { IconTile } from "@/components/atoms/icon-tile";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { RelativeTime } from "@/components/atoms/relative-time";
import { KnowledgeStatusBadge } from "@/components/molecules/knowledge-badge";
import { Button } from "@/components/atoms/ui/button";
import { useRuns } from "@/providers/runs-provider";
import { useFactory } from "@/providers/factory-provider";
import {
  groupRequestSpecsByArticle,
  knowledgeAreaLabel,
  knowledgeSummary,
  livingSpecIsStale,
  searchKnowledge,
} from "@/lib/knowledge";
import type { KnowledgeArea, KnowledgeRequestSpec } from "@/lib/types";
import { useTabParam } from "@/hooks/use-tab-param";
import { cn } from "@/lib/utils";

const knowledgeTabs = ["current", "requests", "glossary", "drift"] as const;
type KnowledgeTab = (typeof knowledgeTabs)[number];

const areas: Array<KnowledgeArea | "all"> = [
  "all",
  "forms",
  "embed",
  "submissions",
  "emails",
  "entries",
  "settings",
  "security",
];

export function KnowledgePage() {
  return <KnowledgeCatalog />;
}

function KnowledgeCatalog() {
  const { plugins, selectedPluginId, setSelectedPluginId } = useFactory();
  const plugin = plugins.find((item) => item.id === selectedPluginId) ?? plugins[0];
  const { getKnowledge, resolveDrift } = useRuns();
  const catalog = getKnowledge(plugin?.id ?? "formflow");
  const [tab, setTab] = useTabParam(knowledgeTabs, "current");
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const areaParam = searchParams.get("area");
  const area: KnowledgeArea | "all" =
    areaParam && areas.includes(areaParam as KnowledgeArea | "all")
      ? (areaParam as KnowledgeArea | "all")
      : "all";

  function patch(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    setSearchParams(params, { replace: true });
  }
  const summary = knowledgeSummary(catalog);
  const hits = useMemo(() => searchKnowledge(catalog, query), [catalog, query]);

  const filteredArticles = useMemo(() => {
    return hits.articles.filter(
      (article) =>
        article.status === "current" && (area === "all" || article.area === area)
    );
  }, [area, hits.articles]);

  const filteredRequests = useMemo(() => {
    return hits.requestSpecs.filter((item) => area === "all" || item.area === area);
  }, [area, hits.requestSpecs]);

  const unpublishedRequests = useMemo(
    () => filteredRequests.filter((item) => item.phase !== "published"),
    [filteredRequests]
  );
  const publishedRequests = useMemo(
    () => filteredRequests.filter((item) => item.phase === "published"),
    [filteredRequests]
  );
  const unpublishedGroups = useMemo(
    () => groupRequestSpecsByArticle(unpublishedRequests, catalog.articles),
    [catalog.articles, unpublishedRequests]
  );
  const publishedGroups = useMemo(
    () => groupRequestSpecsByArticle(publishedRequests, catalog.articles),
    [catalog.articles, publishedRequests]
  );

  const openDrift = catalog.driftFindings.filter((item) => item.status === "open");

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow={`${plugin?.name ?? "FormFlow"} · Current specs`}
          title={`How ${plugin?.name ?? "FormFlow"} works today`}
          description="These current specs describe product behavior. A request can propose a change. Merge publishes the next version."
          icon={<Library className="size-5" aria-hidden="true" />}
        />
      }
    >
        <section className="grid gap-3 sm:grid-cols-3" aria-label="Current spec summary">
          <SummaryStat
            label="Current specs"
            value={summary.current}
            hint="How the product works today"
            onClick={() => setTab("current")}
          />
          <SummaryStat
            label="Unpublished changes"
            value={summary.unpublished}
            hint="Proposed on requests. Current behavior stays until merge."
            onClick={() => setTab("requests")}
          />
          <SummaryStat
            label="Published from requests"
            value={summary.publishedFromRequests}
            hint="Merged changes already written into a current spec"
            onClick={() => setTab("requests")}
          />
        </section>

        {catalog.baseline ? (
          <p className="text-sm text-muted-foreground">
            {`Release ${catalog.baseline.releaseVersion} uses ${catalog.baseline.livingSpecVersions.length} current spec version${catalog.baseline.livingSpecVersions.length === 1 ? "" : "s"}.`}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Plugin catalog">
          {plugins.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedPluginId(item.id)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                selectedPluginId === item.id
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:bg-muted"
              )}
            >
              {item.name}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => patch({ q: event.target.value || null })}
              placeholder="Search current specs, proposed changes, or glossary"
              aria-label="Search current specs"
              className="h-10 pl-8"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Product area">
          {areas.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => patch({ area: item === "all" ? null : item })}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                area === item
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:bg-muted"
              )}
            >
              {item === "all" ? "All areas" : knowledgeAreaLabel[item]}
            </button>
          ))}
        </div>

        <SegmentTabs
          value={tab}
          onValueChange={(next) => setTab(next as KnowledgeTab)}
          items={[
            { value: "current", label: "Current specs", count: filteredArticles.length },
            { value: "requests", label: "Proposed changes", count: unpublishedRequests.length },
            { value: "glossary", label: "Glossary", count: hits.glossary.length },
            { value: "drift", label: "Drift", count: openDrift.length },
          ]}
        >
          <SegmentPanel value="current" className="space-y-3">
            {filteredArticles.length === 0 ? (
              <EmptyState
                illustration={<EmptySearchArt />}
                title="No matching specs"
                description="Try another area or a shorter search."
              />
            ) : (
              <ul className="space-y-2">
                {filteredArticles.map((article) => {
                  const unpublished = unpublishedRequests.filter(
                    (item) => item.articleId === article.id
                  );
                  return (
                    <li key={article.id} className="surface-card px-4 py-4">
                      <Link
                        href={`/knowledge/${article.id}`}
                        className="flex flex-col gap-3 hover-surface sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-semibold">{article.title}</h2>
                            <KnowledgeStatusBadge status={article.status} />
                            {livingSpecIsStale(article, new Date().toISOString()) ? (
                              <span className="text-xs text-amber-700 dark:text-amber-400">Needs confirm</span>
                            ) : null}
                          </div>
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {article.summary}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {knowledgeAreaLabel[article.area]} · Version {article.currentVersion} · Owner {article.owner}
                            {unpublished.length > 0
                              ? ` · ${unpublished.length} unpublished change${unpublished.length === 1 ? "" : "s"}`
                              : ""}
                          </p>
                        </div>
                        <p className="shrink-0 text-xs text-muted-foreground">
                          Confirmed <RelativeTime iso={article.lastConfirmedAt} />
                        </p>
                      </Link>
                      {unpublished.length > 0 ? (
                        <ul className="mt-3 space-y-1.5 border-t border-border/70 pt-3">
                          {unpublished.map((item) => (
                            <li key={item.requestId}>
                              <Link
                                href={`/requests/${item.runId}?tab=requirements`}
                                className="flex flex-wrap items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-muted/60"
                              >
                                <span className="text-muted-foreground">Changes this spec:</span>
                                <span className="font-medium">{item.title}</span>
                                <KnowledgeStatusBadge status={item.phase} />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </SegmentPanel>

          <SegmentPanel value="requests" className="space-y-6">
            {filteredRequests.length === 0 ? (
              <EmptyState
                illustration={<EmptySearchArt />}
                title="No matching proposed changes"
                description="Draft and in-flight requests appear here until merge publishes them onto a current spec."
              />
            ) : (
              <>
                <RequestSpecGroups
                  heading="Unpublished changes"
                  empty="No unpublished changes in this view."
                  groups={unpublishedGroups}
                />
                {publishedGroups.length > 0 ? (
                  <RequestSpecGroups
                    heading="Already published"
                    empty=""
                    groups={publishedGroups}
                  />
                ) : null}
              </>
            )}
          </SegmentPanel>

          <SegmentPanel value="glossary">
            <ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border bg-card">
              {hits.glossary.map((term) => (
                <li key={term.term} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-6">
                  <div className="flex items-start gap-2 sm:w-48 sm:shrink-0">
                    <IconTile tone="muted" className="size-8">
                      <BookOpen className="size-3.5" aria-hidden="true" />
                    </IconTile>
                    <p className="pt-1.5 text-sm font-medium">{term.term}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm leading-relaxed text-muted-foreground">{term.definition}</p>
                    {term.articleId ? (
                      <Link
                        href={`/knowledge/${term.articleId}`}
                        className="mt-1 inline-block text-xs font-medium text-primary hover:underline"
                      >
                        Open current spec
                      </Link>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </SegmentPanel>

          <SegmentPanel value="drift" className="space-y-3">
            {catalog.driftFindings.length === 0 ? (
              <p className="text-sm text-muted-foreground">No spec drift findings.</p>
            ) : (
              <ul className="space-y-2">
                {catalog.driftFindings.map((finding) => (
                  <li key={finding.id} className="surface-card px-4 py-4">
                    <p className="text-sm font-medium">{finding.detail}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {finding.kind.replaceAll("_", " ")} · {finding.status}
                    </p>
                    {finding.status === "open" ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => resolveDrift(finding.id, "fix_code")}>
                          Fix code
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => resolveDrift(finding.id, "fix_spec")}>
                          Fix spec
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => resolveDrift(finding.id, "accepted")}>
                          Accept
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </SegmentPanel>
        </SegmentTabs>
    </PageTemplate>
  );
}

function RequestSpecGroups({
  heading,
  empty,
  groups,
}: {
  heading: string;
  empty: string;
  groups: Array<{ articleId: string; title: string; specs: KnowledgeRequestSpec[] }>;
}) {
  if (groups.length === 0) {
    return empty ? <p className="text-sm text-muted-foreground">{empty}</p> : null;
  }

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">{heading}</h2>
      <div className="space-y-4">
        {groups.map((group) => (
          <div key={group.articleId} className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-medium">Changes {group.title}</p>
              <Link
                href={`/knowledge/${group.articleId}`}
                className="text-xs font-medium text-primary hover:underline"
              >
                Open current spec
              </Link>
            </div>
            <ul className="space-y-2">
              {group.specs.map((item) => (
                <li key={item.requestId} className="surface-card px-4 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                    <KnowledgeStatusBadge status={item.phase} />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{item.snapshot.summary}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {knowledgeAreaLabel[item.area]}
                    {item.basedOnArticleVersion ? ` · written against version ${item.basedOnArticleVersion}` : ""}
                    {item.publishedVersion ? ` · published as ${item.publishedVersion}` : ""}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      nativeButton={false}
                      render={<Link href={`/requests/${item.runId}?tab=requirements`} />}
                    >
                      Open request
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      nativeButton={false}
                      render={<Link href={`/knowledge/${item.articleId}?from=${item.requestId}`} />}
                    >
                      Open current spec
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function SummaryStat({
  label,
  value,
  hint,
  onClick,
}: {
  label: string;
  value: number;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="surface-card px-4 py-4 text-left hover-surface"
    >
      <p className="text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
      <p className="mt-2 text-sm font-medium">{label}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </button>
  );
}
