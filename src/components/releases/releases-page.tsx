import { Link } from "@/components/link";
import { Rocket } from "lucide-react";
import { PageBody, PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useFactory } from "@/components/factory/factory-provider";
import { getDoraMetrics } from "@/lib/data";
import { formatPercent } from "@/lib/format";
import { useRuns } from "@/components/runs/runs-provider";
import { groupRequests } from "@/lib/requests";

export function ReleasesPage() {
  const { releases, advanceRelease, rollbackRelease, can, recordAudit } = useFactory();
  const { runs } = useRuns();
  const dora = getDoraMetrics();
  const unpublished = groupRequests(runs)
    .map((group) => group.latest)
    .filter((run) => run.status === "merged" && !releases.some((item) => item.runId === run.id));

  return (
    <>
      <PageHeader
        eyebrow="Work"
        title="Releases"
        description="After merge, ship to staging, publish to WordPress.org, or roll back if FormFlow is unhealthy."
        icon={<Rocket className="size-5" aria-hidden="true" />}
      />
      <PageBody>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Dora label="Lead time" value={`${dora.leadTimeHours}h`} hint="Request to live" />
          <Dora label="Deploys / week" value={String(dora.deployFrequencyPerWeek)} hint="How often FormFlow ships" />
          <Dora label="Change fail rate" value={formatPercent(dora.changeFailRate)} hint="Releases that needed a fix" />
          <Dora label="Recovery" value={`${dora.recoveryHours}h`} hint="Time to restore a bad release" />
          <Dora label="Rework" value={formatPercent(dora.reworkRate)} hint="Shipped work that had to be redone" />
        </div>

        {unpublished.length > 0 ? (
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Merged, not released yet</h2>
            {unpublished.map((run) => (
              <div key={run.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
                <div>
                  <p className="font-medium">{run.title}</p>
                  <p className="text-sm text-muted-foreground">Ready for staging.</p>
                </div>
                <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/runs/${run.id}`} />}>
                  Open request
                </Button>
              </div>
            ))}
          </section>
        ) : null}

        <ul className="space-y-3">
          {releases.map((release) => (
            <li key={release.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{release.title}</p>
                  <p className="text-sm text-muted-foreground">Version {release.version}</p>
                </div>
                <Badge variant="outline" className="capitalize">
                  {release.health.replace("_", " ")}
                </Badge>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Step label="Staging" value={release.staging} />
                <Step label="WordPress.org" value={release.wpOrg} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={!can("release") || release.staging === "live"}
                  onClick={() => {
                    advanceRelease(release.id, "staging");
                    recordAudit("Released to staging", release.id, release.title);
                  }}
                >
                  Put on staging
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!can("release") || release.wpOrg === "published"}
                  onClick={() => {
                    advanceRelease(release.id, "wporg");
                    recordAudit("Published to WordPress.org", release.id, release.title);
                  }}
                >
                  Publish to WordPress.org
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!can("rollback") || release.health === "rolled_back"}
                  onClick={() => {
                    rollbackRelease(release.id);
                    recordAudit("Rolled back release", release.id, release.title);
                  }}
                >
                  Roll back
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </PageBody>
    </>
  );
}

function Dora({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Step({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border px-3 py-2 text-sm">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="capitalize">{value.replace("_", " ")}</p>
    </div>
  );
}
