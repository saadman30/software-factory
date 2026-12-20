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
import { useRuns } from "@/providers/runs-provider";
import { useFactory } from "@/providers/factory-provider";
import { PluginScope } from "@/components/molecules/plugin-scope";
import {
  knowledgeAreaLabel,
  knowledgeSummary,
  searchKnowledge,
} from "@/lib/knowledge";
import type { KnowledgeArea } from "@/lib/types";
import { useTabParam } from "@/hooks/use-tab-param";
import { cn } from "@/lib/utils";

const knowledgeTabs = ["current", "requests", "glossary"] as const;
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
  return (
    <PluginScope title="Knowledge">
      <KnowledgeCatalog />
    </PluginScope>
  );
}

function KnowledgeCatalog() {
  const { plugins, selectedPluginId } = useFactory();
  const plugin = plugins.find((item) => item.id === selectedPluginId) ?? plugins[0];
  const { getKnowledge } = useRuns();
  const catalog = getKnowledge();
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

  const filtered = useMemo(() => {
    const hits = searchKnowledge(catalog, query);
    return {
      articles: hits.articles.filter(
        (article) =>
          article.status === "current" && (area === "all" || article.area === area)
      ),
      requestSpecs: hits.requestSpecs.filter(
        (item) => area === "all" || item.area === area
      ),
    };
  }, [area, catalog, query]);

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow={`${plugin?.name ?? "FormFlow"} · Knowledge`}
          title={`${plugin?.name ?? "FormFlow"} spec catalog`}
          description="Search current specs by area and version. Open a spec to learn how it works or propose a change."
          icon={<Library className="size-5" aria-hidden="true" />}
        />
      }
    >
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Knowledge summary">
          <SummaryStat label="Current specs" value={summary.current} />
          <SummaryStat label="Proposed from requests" value={summary.proposed} />
          <SummaryStat label="Published from requests" value={summary.publishedFromRequests} />
          <SummaryStat label="Recorded versions" value={summary.versions} />
        </section>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => patch({ q: event.target.value || null })}
              placeholder="Search specs, areas, or request titles"
              aria-label="Search knowledge"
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
            { value: "current", label: "Current specs", count: filtered.articles.length },
            { value: "requests", label: "From requests", count: filtered.requestSpecs.length },
            { value: "glossary", label: "Glossary", count: catalog.glossary.length },
          ]}
        >
          <SegmentPanel value="current" className="space-y-3">
            {filtered.articles.length === 0 ? (
              <EmptyState
                illustration={<EmptySearchArt />}
                title="No matching specs"
                description="Try another area or a shorter search."
              />
            ) : (
              <ul className="space-y-2">
                {filtered.articles.map((article) => (
                  <li key={article.id}>
                    <Link
                      href={`/knowledge/${article.id}`}
                      className="surface-card flex flex-col gap-3 px-4 py-4 hover-surface sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold">{article.title}</h2>
                          <KnowledgeStatusBadge status={article.status} />
                        </div>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          {article.summary}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {knowledgeAreaLabel[article.area]} · Version {article.currentVersion}
                          {article.proposedChanges.length > 0
                            ? ` · ${article.proposedChanges.length} proposed change${article.proposedChanges.length === 1 ? "" : "s"}`
                            : ""}
                        </p>
                      </div>
                      <p className="shrink-0 text-xs text-muted-foreground">
                        Updated <RelativeTime iso={article.updatedAt} />
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SegmentPanel>

          <SegmentPanel value="requests" className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Each factory request carries a change spec. Merge publishes that spec as a new living-spec version.
            </p>
            {filtered.requestSpecs.length === 0 ? (
              <EmptyState
                illustration={<EmptySearchArt />}
                title="No matching request specs"
                description="Try another area or a shorter search."
              />
            ) : (
              <ul className="space-y-2">
                {filtered.requestSpecs.map((item) => (
                  <li key={item.requestId}>
                    <Link
                      href={`/knowledge/${item.articleId}?from=${item.requestId}`}
                      className="surface-card flex flex-col gap-3 px-4 py-4 hover-surface sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold">{item.title}</h2>
                          <KnowledgeStatusBadge status={item.phase} />
                        </div>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          {item.snapshot.summary}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {knowledgeAreaLabel[item.area]} · {item.requester.name}
                          {item.publishedVersion ? ` · Version ${item.publishedVersion}` : ""}
                        </p>
                      </div>
                      <p className="shrink-0 text-xs text-muted-foreground">
                        Updated <RelativeTime iso={item.updatedAt} />
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SegmentPanel>

          <SegmentPanel value="glossary">
            <ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border bg-card">
              {catalog.glossary.map((term) => (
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
                        Open related spec
                      </Link>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </SegmentPanel>
        </SegmentTabs>
    </PageTemplate>
  );
}

function SummaryStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="surface-card px-4 py-4">
      <p className="text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
      <p className="mt-2 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
