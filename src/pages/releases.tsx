import { useState } from "react";
import { Link } from "@/components/atoms/link";
import { Rocket } from "lucide-react";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { Button } from "@/components/atoms/ui/button";
import { Badge } from "@/components/atoms/ui/badge";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";
import { PluginScope } from "@/components/molecules/plugin-scope";
import { useFactory } from "@/providers/factory-provider";
import { useRuns } from "@/providers/runs-provider";
import { groupRequests } from "@/lib/requests";
import { requestHref } from "@/lib/paths";
import { cn } from "@/lib/utils";

export function ReleasesPage() {
  return (
    <PluginScope title="Releases">
      <ReleasesBody />
    </PluginScope>
  );
}

function ReleasesBody() {
  const { releases, advanceRelease, rollbackRelease, can, recordAudit } = useFactory();
  const { runs } = useRuns();
  const [rollbackId, setRollbackId] = useState<string | null>(null);
  const unpublished = groupRequests(runs)
    .map((group) => group.latest)
    .filter((run) => run.status === "merged" && !releases.some((item) => item.runId === run.id));

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Work"
          title="Releases"
          description="Merge, then staging, then WordPress.org. Staging health gates the public release."
          icon={<Rocket className="size-5" aria-hidden="true" />}
        />
      }
    >
      {unpublished.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Merged, not released yet</h2>
          {unpublished.map((run) => (
            <div key={run.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
              <div>
                <p className="font-medium">{run.title}</p>
                <p className="text-sm text-muted-foreground">Ready for staging.</p>
              </div>
              <Button variant="outline" size="sm" nativeButton={false} render={<Link href={requestHref(run.id)} />}>
                Open factory run
              </Button>
            </div>
          ))}
        </section>
      ) : null}

      <ul className="space-y-3">
        {releases.map((release) => {
          const stagingReady = release.staging === "live" && release.health === "healthy";
          return (
            <li key={release.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{release.title}</p>
                  <p className="text-sm text-muted-foreground">Version {release.version}</p>
                  {release.livingSpecBaseline?.length ? (
                    <p className="text-xs text-muted-foreground">
                      Specs:{" "}
                      {release.livingSpecBaseline
                        .map((item) => `${item.articleId} ${item.version}`)
                        .join(", ")}
                    </p>
                  ) : null}
                  <Link href={requestHref(release.runId)} className="text-sm text-primary hover:underline">
                    Open factory run
                  </Link>
                </div>
                <Badge variant="outline" className="capitalize">
                  {release.health.replace("_", " ")}
                </Badge>
              </div>
              <ol className="mt-4 grid gap-2 sm:grid-cols-3">
                <PipeStep label="Merge" state="done" />
                <PipeStep
                  label="Staging"
                  state={release.staging === "live" ? "done" : "current"}
                  detail={release.staging}
                />
                <PipeStep
                  label="WordPress.org"
                  state={release.wpOrg === "published" ? "done" : stagingReady ? "current" : "waiting"}
                  detail={release.wpOrg}
                />
              </ol>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={release.staging === "live" ? "outline" : "default"}
                  disabled={!can("release") || release.staging === "live"}
                  onClick={() => {
                    advanceRelease(release.id, "staging");
                    recordAudit("Released to staging", release.id, release.title);
                  }}
                >
                  {release.staging === "live" ? "On staging" : "Put on staging"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!can("release") || release.wpOrg === "published" || !stagingReady}
                  onClick={() => {
                    advanceRelease(release.id, "wporg");
                    recordAudit("Published to WordPress.org", release.id, release.title);
                  }}
                >
                  Publish to WordPress.org
                </Button>
                {!stagingReady && release.wpOrg !== "published" ? (
                  <p className="self-center text-xs text-muted-foreground">
                    WordPress.org waits until staging is live and healthy.
                  </p>
                ) : null}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!can("rollback") || release.health === "rolled_back"}
                  onClick={() => setRollbackId(release.id)}
                >
                  Roll back
                </Button>
              </div>
              {!can("release") ? (
                <p className="mt-2 text-xs text-muted-foreground">Release needs a developer or engineering lead.</p>
              ) : null}
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={rollbackId !== null}
        title="Roll back this release?"
        description="Staging returns to the previous version in this preview."
        confirmLabel="Roll back"
        tone="destructive"
        onOpenChange={(open) => !open && setRollbackId(null)}
        onConfirm={() => {
          if (!rollbackId) return;
          const release = releases.find((item) => item.id === rollbackId);
          rollbackRelease(rollbackId);
          if (release) recordAudit("Rolled back release", release.id, release.title);
        }}
      />
    </PageTemplate>
  );
}

function PipeStep({
  label,
  state,
  detail,
}: {
  label: string;
  state: "done" | "current" | "waiting";
  detail?: string;
}) {
  return (
    <li
      className={cn(
        "rounded-lg border px-3 py-2 text-sm",
        state === "done" && "border-emerald-500/30 bg-emerald-500/10",
        state === "current" && "border-primary/30 bg-primary/8",
        state === "waiting" && "border-border"
      )}
    >
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="capitalize">{detail?.replace("_", " ") ?? (state === "done" ? "Done" : "Waiting")}</p>
    </li>
  );
}
