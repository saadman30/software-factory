import { useMemo } from "react";
import { Link } from "@/components/atoms/link";
import { ArrowRight, PenLine } from "lucide-react";
import { Button } from "@/components/atoms/ui/button";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { StatusBadge } from "@/components/molecules/status-badge";
import { PersonAvatar } from "@/components/atoms/person-avatar";
import { EmptyInboxArt } from "@/components/atoms/illustrations";
import { EmptyState } from "@/components/molecules/empty-state";
import { useRuns } from "@/providers/runs-provider";
import { runStatusCopy } from "@/lib/copy";
import { RelativeTime } from "@/components/atoms/relative-time";
import { groupRequests } from "@/lib/requests";
import { cn } from "@/lib/utils";
import { useFactory } from "@/providers/factory-provider";
import { personNeedsRun, sortInbox } from "@/lib/inbox";
import { buildRunOps, slaLabel } from "@/lib/ops";
import { paths, requestHref } from "@/lib/paths";
import { PluginScope } from "@/components/molecules/plugin-scope";
import { runToneRail } from "@/lib/visuals";

export function HomePage() {
  return (
    <PluginScope title="Inbox">
      <HomeInbox />
    </PluginScope>
  );
}

function HomeInbox() {
  const { runs } = useRuns();
  const { factoryStopped, currentUser, intake } = useFactory();
  const requests = useMemo(() => groupRequests(runs), [runs]);
  const inbox = useMemo(
    () =>
      sortInbox(
        requests
          .map((request) => request.latest)
          .filter((run) => personNeedsRun(currentUser, run))
      ),
    [currentUser, requests]
  );

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow={`${currentUser.name} · Inbox`}
          title="What needs you"
          description="Requests waiting on a person, sorted by response window and next action."
          actions={
            <Button variant="outline" nativeButton={false} render={<Link href={paths.newRequest} />}>
              <PenLine className="size-4" aria-hidden="true" />
              New request
            </Button>
          }
        />
      }
    >
      <div className="space-y-4">
        {factoryStopped ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm">
            The factory is stopped. Open Governance to start it again.
          </div>
        ) : null}
        <p className="text-sm text-muted-foreground">
          Signed in as {currentUser.name}. {intake.length} incoming{" "}
          {intake.length === 1 ? "signal" : "signals"}.
        </p>

        <section aria-labelledby="attention-heading" className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="attention-heading" className="text-lg font-semibold tracking-tight">
                Inbox
              </h2>
              <p className="text-sm text-muted-foreground">
                Sorted by how late the response window is.
              </p>
            </div>
            <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={`${paths.requests}?filter=needs_you`} />}>
              Open work list
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>
          </div>

          {inbox.length === 0 ? (
            <EmptyState
              illustration={<EmptyInboxArt />}
              title="Nothing is waiting on you"
              description="Describe a change, approve the plan when the factory writes it, then review, merge, and release."
              action={
                <Button nativeButton={false} render={<Link href={paths.newRequest} />}>
                  <PenLine className="size-4" aria-hidden="true" />
                  New request
                </Button>
              }
            />
          ) : (
            <ul className="overflow-hidden rounded-xl border border-border bg-card">
              {inbox.map((run, index) => {
                const ops = buildRunOps(run, runs, runs);
                const sla = slaLabel(run, ops.slaHours);
                const tone = runStatusCopy[run.status].tone;
                return (
                  <li key={run.id} className={cn(index > 0 && "border-t border-border")}>
                    <Link
                      href={requestHref(run.id)}
                      className="group relative flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-accent/40"
                    >
                      <span
                        className={cn("absolute inset-y-0 left-0 w-0.5", runToneRail(tone))}
                        aria-hidden="true"
                      />
                      <div className="flex min-w-0 items-center gap-3 pl-1">
                        <PersonAvatar name={run.requester.name} className="size-8 text-xs" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-medium">{run.title}</span>
                            <StatusBadge status={run.status} />
                          </div>
                          <p className="mt-0.5 truncate text-sm text-muted-foreground">
                            {runStatusCopy[run.status].next}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span>{sla}</span>
                            <span aria-hidden="true">·</span>
                            <RelativeTime iso={run.createdAt} />
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </PageTemplate>
  );
}
