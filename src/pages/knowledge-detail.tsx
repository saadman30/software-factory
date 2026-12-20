import { useState } from "react";
import { Link } from "@/components/atoms/link";
import { useNavigate, useParams } from "react-router";
import { ArrowLeft, History, Library, PenLine, ScrollText } from "lucide-react";
import { toast } from "sonner";
import { PageTemplate } from "@/components/templates/page-layout";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptyMissingArt } from "@/components/atoms/illustrations";
import { Button } from "@/components/atoms/ui/button";
import { Input } from "@/components/atoms/ui/input";
import { Textarea } from "@/components/atoms/ui/textarea";
import { MonacoDiff } from "@/components/atoms/monaco-diff";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { RelativeTime } from "@/components/atoms/relative-time";
import { KnowledgeSnapshotView } from "@/components/organisms/knowledge-snapshot";
import { KnowledgeStatusBadge } from "@/components/molecules/knowledge-badge";
import { useRuns } from "@/providers/runs-provider";
import { useFactory } from "@/providers/factory-provider";
import { knowledgeAreaLabel, livingSpecIsStale, snapshotToMarkdown } from "@/lib/knowledge";
import { livingSpecYamlName } from "@/lib/session-store";
import { formatDate } from "@/lib/format";
import { useTabParam } from "@/hooks/use-tab-param";
import { cn } from "@/lib/utils";

const detailTabs = ["learn", "history", "requests"] as const;
type DetailTab = (typeof detailTabs)[number];

function KnowledgeDetail({ id }: { id: string }) {
  const { getKnowledge, getKnowledgeArticle, startChangeFromArticle, confirmKnowledge, promoteDecision } = useRuns();
  const { can, recordAudit, currentUser } = useFactory();
  const navigate = useNavigate();
  const article = getKnowledgeArticle(id);
  const catalog = getKnowledge(article?.pluginId ?? "formflow");
  const [tab, setTab] = useTabParam(detailTabs, "learn");
  const versions = article?.versions ?? [];
  const [selectedVersion, setSelectedVersion] = useState(
    () => versions.at(-1)?.version ?? article?.currentVersion ?? ""
  );
  const [decisionQuestion, setDecisionQuestion] = useState(
    id === "kb-entry-lookup" ? "Public lookup authorization" : ""
  );
  const [decisionText, setDecisionText] = useState(
    id === "kb-entry-lookup"
      ? "Public form lookups stay logged-out, and the query stays prepared."
      : ""
  );

  const selected = versions.find((item) => item.version === selectedVersion) ?? versions.at(-1);
  const previous = (() => {
    if (!selected) return undefined;
    const index = versions.findIndex((item) => item.version === selected.version);
    return index > 0 ? versions[index - 1] : undefined;
  })();

  const relatedRequests = catalog.requestSpecs.filter((item) => item.articleId === id);
  const unpublishedRequests = relatedRequests.filter((item) => item.phase !== "published");
  const publishedRequests = relatedRequests.filter((item) => item.phase === "published");
  const openDraft = relatedRequests.find((item) => item.phase === "draft");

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
          description="That current spec is not in this FormFlow catalog."
          action={
            <Button variant="outline" nativeButton={false} render={<Link href="/knowledge" />}>
              Back to current specs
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
          Current specs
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
              Owner {article.owner} · Reviewers {article.reviewers.join(", ")} · Confirmed{" "}
              <RelativeTime iso={article.lastConfirmedAt} />
              {livingSpecIsStale(article, new Date().toISOString()) ? " · Needs confirm" : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={writeNewSpec} disabled={!can("edit_spec")}>
              <PenLine className="size-3.5" aria-hidden="true" />
              Write a new spec
            </Button>
            <Button
              variant="outline"
              disabled={!can("publish_knowledge")}
              onClick={() => {
                confirmKnowledge(article.id);
                recordAudit("Confirmed current spec", article.id, `${article.title} ${article.currentVersion}`);
                toast.success("Current spec confirmed");
              }}
            >
              Confirm current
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

        {unpublishedRequests.length > 0 ? (
          <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
            <p className="font-medium">
              {unpublishedRequests.length === 1
                ? "1 unpublished change"
                : `${unpublishedRequests.length} unpublished changes`}
            </p>
            <p className="mt-1 text-muted-foreground">
              Current behavior stays in place until merge publishes the next version.
            </p>
            <ul className="mt-2 space-y-1">
              {unpublishedRequests.map((item) => (
                  <li key={item.requestId} className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/requests/${item.runId}?tab=requirements`}
                      className="font-medium text-primary hover:underline"
                    >
                      {item.title}
                    </Link>
                    <KnowledgeStatusBadge status={item.phase} />
                  </li>
                ))}
            </ul>
            {openDraft ? (
              <div className="mt-3">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-auto max-w-full whitespace-normal py-1.5 text-left"
                  nativeButton={false}
                  render={<Link href={`/requests/${openDraft.runId}?tab=requirements`} />}
                >
                  Continue draft “{openDraft.title}”
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Write a new spec or describe a change to propose the next version of this current behavior.
          </p>
        )}

        <SegmentTabs
          value={tab}
          onValueChange={(next) => setTab(next as DetailTab)}
          items={[
            { value: "learn", label: "How it works", icon: <Library className="size-3.5" aria-hidden="true" /> },
            { value: "history", label: "History", count: versions.length, icon: <History className="size-3.5" aria-hidden="true" /> },
            { value: "requests", label: "Proposed changes", count: unpublishedRequests.length },
          ]}
        >
          <SegmentPanel value="learn" className="space-y-4">
            <KnowledgeSnapshotView snapshot={article.snapshot} />
            <p className="font-mono text-xs text-muted-foreground">
              {livingSpecYamlName(article.id, article.currentVersion, article.pluginId)}
            </p>
            {can("publish_knowledge") ? (
              <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
                <p className="font-medium">Record a decision on this current spec</p>
                <p className="mt-1 text-muted-foreground">
                  Use this when a review or incident settles product behavior without a code merge.
                </p>
                <div className="mt-3 space-y-2">
                  <Input
                    value={decisionQuestion}
                    onChange={(event) => setDecisionQuestion(event.target.value)}
                    placeholder="Question this decision settles"
                    aria-label="Decision question"
                  />
                  <Textarea
                    value={decisionText}
                    onChange={(event) => setDecisionText(event.target.value)}
                    rows={3}
                    placeholder="The behavior this current spec should now record"
                    aria-label="Decision"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!decisionQuestion.trim() || !decisionText.trim()}
                    onClick={() => {
                      promoteDecision(article.id, decisionQuestion.trim(), decisionText.trim());
                      recordAudit(
                        "Promoted decision",
                        article.id,
                        `${currentUser.name} recorded a living-spec decision`
                      );
                      toast.success("Decision recorded on the current spec");
                    }}
                  >
                    Record decision
                  </Button>
                </div>
              </div>
            ) : null}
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

          <SegmentPanel value="requests" className="space-y-6">
            {relatedRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No requests have proposed a change to this current spec yet.
              </p>
            ) : (
              <>
                {unpublishedRequests.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No unpublished changes. Current behavior stays as this spec describes it.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {unpublishedRequests.map((item) => (
                      <li key={item.requestId} className="surface-card px-4 py-4">
                        <p className="text-xs text-muted-foreground">Changes this spec</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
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
                        </div>
                        <div className="mt-4 border-t border-border/70 pt-4">
                          <KnowledgeSnapshotView snapshot={item.snapshot} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {publishedRequests.length > 0 ? (
                  <section className="space-y-2">
                    <h2 className="text-sm font-semibold">Already published</h2>
                    <ul className="space-y-2">
                      {publishedRequests.map((item) => (
                        <li key={item.requestId} className="surface-card px-4 py-4">
                          <p className="text-xs text-muted-foreground">Published onto this spec</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold">{item.title}</h3>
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
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </>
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
