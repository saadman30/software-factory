import { useMemo, useState } from "react";
import { Link } from "@/components/atoms/link";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft, History, Library, PenLine, ScrollText } from "lucide-react";
import { toast } from "sonner";
import { PageTemplate } from "@/components/templates/page-layout";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptyMissingArt } from "@/components/atoms/illustrations";
import { Button } from "@/components/atoms/ui/button";
import { MonacoDiff } from "@/components/atoms/monaco-diff";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { RelativeTime } from "@/components/atoms/relative-time";
import { KnowledgeSnapshotView } from "@/components/organisms/knowledge-snapshot";
import { KnowledgeStatusBadge } from "@/components/molecules/knowledge-badge";
import { useRuns } from "@/providers/runs-provider";
import { knowledgeAreaLabel, snapshotToMarkdown } from "@/lib/knowledge";
import { formatDate } from "@/lib/format";
import { useTabParam } from "@/hooks/use-tab-param";
import { cn } from "@/lib/utils";

const detailTabs = ["learn", "history", "requests"] as const;
type DetailTab = (typeof detailTabs)[number];

function KnowledgeDetail({ id }: { id: string }) {
  const { getKnowledge, getKnowledgeArticle, startChangeFromArticle } = useRuns();
  const navigate = useNavigate();
  const catalog = getKnowledge();
  const article = getKnowledgeArticle(id);
  const [tab, setTab] = useTabParam(detailTabs, "learn");
  const [searchParams] = useSearchParams();
  const fromRequest = searchParams.get("from");
  const versions = useMemo(() => article?.versions ?? [], [article]);
  const [selectedVersion, setSelectedVersion] = useState(
    () => versions.at(-1)?.version ?? article?.currentVersion ?? ""
  );

  const selected = versions.find((item) => item.version === selectedVersion) ?? versions.at(-1);
  const previous = useMemo(() => {
    if (!selected) return undefined;
    const index = versions.findIndex((item) => item.version === selected.version);
    return index > 0 ? versions[index - 1] : undefined;
  }, [selected, versions]);

  const relatedRequests = catalog.requestSpecs.filter((item) => item.articleId === id);
  const openDraft = relatedRequests.find((item) => item.phase === "draft");
  const focusedChange =
    relatedRequests.find((item) => item.requestId === fromRequest) ??
    relatedRequests.find((item) => item.phase !== "published");

  function writeNewSpec() {
    if (!article) return;
    const run = startChangeFromArticle(article.id);
    if (!run) return;
    toast.success("New spec started", {
      description: `Write what should change on “${article.title}”, then send it to the factory.`,
    });
    navigate(`/requests/${run.id}?tab=requirements`);
  }

  if (!article) {
    return (
      <PageTemplate>
        <EmptyState
          illustration={<EmptyMissingArt />}
          title="Spec not found"
          description="That knowledge article is not in the current FormFlow catalog."
          action={
            <Button variant="outline" nativeButton={false} render={<Link href="/knowledge" />}>
              Back to knowledge
            </Button>
          }
        />
      </PageTemplate>
    );
  }

  return (
    <PageTemplate>
      <div className="space-y-4">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 gap-1.5 text-muted-foreground"
          nativeButton={false}
          render={<Link href="/knowledge" />}
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Knowledge
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <p className="text-[11px] font-medium tracking-[0.18em] text-copper uppercase">
              {knowledgeAreaLabel[article.area]} · Version {article.currentVersion}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-pretty-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                {article.title}
              </h1>
              <KnowledgeStatusBadge status={article.status} />
            </div>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
              {article.summary}
            </p>
            <p className="text-xs text-muted-foreground">
              Updated <RelativeTime iso={article.updatedAt} />
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={writeNewSpec}>
              <PenLine className="size-3.5" aria-hidden="true" />
              Write a new spec
            </Button>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={`/new?from=${article.id}`} />}
            >
              <ScrollText className="size-3.5" aria-hidden="true" />
              Describe a change
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
          <p className="font-medium">Change this spec</p>
          <p className="mt-1 text-muted-foreground">
            Write a new request spec against the current behavior, then run it through the factory. Merge publishes the next version of this living spec.
          </p>
          {openDraft ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                nativeButton={false}
                render={<Link href={`/requests/${openDraft.runId}?tab=requirements`} />}
              >
                Continue draft “{openDraft.title}”
              </Button>
            </div>
          ) : null}
        </div>

        {focusedChange && focusedChange.phase !== "published" ? (
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm">
            <p className="font-medium">Proposed change from a request</p>
            <p className="mt-1 text-muted-foreground">
              “{focusedChange.title}” is a proposed change. Merge publishes it as the next version.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" nativeButton={false} render={<Link href={`/requests/${focusedChange.runId}?tab=requirements`} />}>
                Open the request
              </Button>
            </div>
          </div>
        ) : null}

        <SegmentTabs
          value={tab}
          onValueChange={(next) => setTab(next as DetailTab)}
          items={[
            { value: "learn", label: "Learn", icon: <Library className="size-3.5" aria-hidden="true" /> },
            { value: "history", label: "History", count: versions.length, icon: <History className="size-3.5" aria-hidden="true" /> },
            { value: "requests", label: "From requests", count: relatedRequests.length },
          ]}
        >
          <SegmentPanel value="learn" className="space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
                <p className="text-xs text-muted-foreground">Area owner</p>
                <p className="mt-1 font-medium">{knowledgeAreaLabel[article.area]} team</p>
              </div>
              <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
                <p className="text-xs text-muted-foreground">Files the factory should read</p>
                <p className="mt-1 font-medium">{article.snapshot.contextFiles.length || 1} files</p>
              </div>
              <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
                <p className="text-xs text-muted-foreground">Related requests</p>
                <p className="mt-1 font-medium">{relatedRequests.length}</p>
              </div>
            </div>
            {article.snapshot.contextFiles.length > 0 ? (
              <div className="rounded-xl border border-border bg-card px-4 py-3">
                <p className="text-sm font-medium">Code context</p>
                <ul className="mt-2 space-y-1 font-mono text-xs text-muted-foreground">
                  {article.snapshot.contextFiles.map((file) => (
                    <li key={file}>{file}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <KnowledgeSnapshotView snapshot={article.snapshot} />
          </SegmentPanel>

          <SegmentPanel value="history" className="space-y-4">
            {versions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                This spec has no published versions yet.
              </p>
            ) : (
              <>
                <ol className="space-y-2">
                  {[...versions].reverse().map((item) => (
                    <li key={item.version}>
                      <button
                        type="button"
                        onClick={() => setSelectedVersion(item.version)}
                        className={cn(
                          "surface-card w-full px-4 py-3 text-left hover-surface",
                          selected?.version === item.version && "ring-1 ring-primary/30"
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium">Version {item.version}</p>
                          <p className="text-xs text-muted-foreground">{formatDate(item.publishedAt)}</p>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{item.note}</p>
                        {item.requestId ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            From request {item.requestId}
                          </p>
                        ) : (
                          <p className="mt-1 text-xs text-muted-foreground">Existing product spec</p>
                        )}
                      </button>
                    </li>
                  ))}
                </ol>

                {selected ? (
                  <div className="space-y-3">
                    <h2 className="text-lg font-semibold">Version {selected.version}</h2>
                    {previous ? (
                      <div className="h-[420px] overflow-hidden rounded-lg border border-border">
                        <MonacoDiff
                          original={snapshotToMarkdown(previous.snapshot)}
                          modified={snapshotToMarkdown(selected.snapshot)}
                          language="markdown"
                        />
                      </div>
                    ) : (
                      <KnowledgeSnapshotView snapshot={selected.snapshot} />
                    )}
                    {selected.requestId ? (
                      <Button
                        variant="outline"
                        size="sm"
                        nativeButton={false}
                        render={
                          <Link
                            href={`/requests/${
                              relatedRequests.find((item) => item.requestId === selected.requestId)
                                ?.runId ?? selected.requestId
                            }`}
                          />
                        }
                      >
                        Open originating request
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </>
            )}
          </SegmentPanel>

          <SegmentPanel value="requests" className="space-y-3">
            {relatedRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No factory requests have changed this spec yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {relatedRequests.map((item) => (
                  <li key={item.requestId} className="surface-card px-4 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold">{item.title}</h2>
                      <KnowledgeStatusBadge status={item.phase} />
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{item.snapshot.summary}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        nativeButton={false}
                        render={<Link href={`/requests/${item.runId}?tab=requirements`} />}
                      >
                        Open request
                      </Button>
                      {item.publishedVersion ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSelectedVersion(item.publishedVersion!);
                            setTab("history");
                          }}
                        >
                          View version {item.publishedVersion}
                        </Button>
                      ) : null}
                    </div>
                    {item.phase !== "published" ? (
                      <div className="mt-4 border-t border-border/70 pt-4">
                        <KnowledgeSnapshotView snapshot={item.snapshot} />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </SegmentPanel>
        </SegmentTabs>

        {article.relatedArticleIds.length > 0 ? (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold">Related specs</h2>
            <div className="flex flex-wrap gap-1.5">
              {article.relatedArticleIds.map((relatedId) => {
                const related = catalog.articles.find((item) => item.id === relatedId);
                if (!related) return null;
                return (
                  <Link
                    key={relatedId}
                    href={`/knowledge/${relatedId}`}
                    className="rounded-md border border-border bg-muted/40 px-2 py-1 text-xs hover:bg-muted"
                  >
                    {related.title}
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}
      </div>
    </PageTemplate>
  );
}

export function KnowledgeDetailPage() {
  const { id } = useParams();
  if (!id) return null;
  return <KnowledgeDetail key={id} id={id} />;
}
