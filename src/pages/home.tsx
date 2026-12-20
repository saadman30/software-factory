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
import { runStatusCopy, specStatusCopy } from "@/lib/copy";
import { RelativeTime } from "@/components/atoms/relative-time";
import { groupRequests } from "@/lib/requests";
import { cn } from "@/lib/utils";
import { useFactory } from "@/providers/factory-provider";
import { personNeedsRun, sortInbox } from "@/lib/inbox";
import { paths } from "@/lib/paths";
import { PluginScope } from "@/components/molecules/plugin-scope";
import { runToneRail } from "@/lib/visuals";
import { isApprovedRequirement, isFactoryRun, isUnapprovedStatus } from "@/lib/workflow";
import type { SpecStatus } from "@/lib/types";

export function HomePage() {
  return (
    <PluginScope title="Inbox">
      <HomeInbox />
    </PluginScope>
  );
}

type InboxItem = {
  id: string;
  title: string;
  href: string;
  status: SpecStatus | import("@/lib/types").RunStatus;
  next: string;
  person: string;
  createdAt: string;
  tone: "attention" | "progress" | "ready" | "done" | "failed";
};

function HomeInbox() {
  const { runs, specs } = useRuns();
  const { factoryStopped, currentUser, intake, can } = useFactory();
  const factoryRuns = useMemo(
    () =>
      sortInbox(
        groupRequests(runs.filter(isFactoryRun))
          .map((request) => request.latest)
          .filter((run) => personNeedsRun(currentUser, run))
      ),
    [currentUser, runs]
  );

  const items = useMemo(() => {
    const next: InboxItem[] = [];
    for (const spec of specs) {
      if (isUnapprovedStatus(spec.status)) {
        const needsAuthor = spec.status === "draft" && (spec.authorName === currentUser.name || can("edit_spec"));
        const needsApprover = spec.status === "awaiting_approval" && can("approve_spec");
        const needsReopen = spec.status === "closed" && can("edit_spec");
        if (!needsAuthor && !needsApprover && !needsReopen) continue;
        next.push({
          id: spec.id,
          title: spec.title,
          href: paths.requirement(spec.id),
          status: spec.status,
          next: specStatusCopy[spec.status].help,
          person: spec.authorName ?? "Unknown",
          createdAt: spec.updatedAt,
          tone: spec.status === "closed" ? "failed" : "attention",
        });
      }
      if (isApprovedRequirement(spec) && can("request_factory_run")) {
        next.push({
          id: spec.id,
          title: spec.title,
          href: paths.requirement(spec.id),
          status: spec.status,
          next: specStatusCopy.approved.help,
          person: spec.approvedBy ?? spec.authorName ?? "Unknown",
          createdAt: spec.updatedAt,
          tone: "ready",
        });
      }
    }
    for (const run of factoryRuns) {
      next.push({
        id: run.id,
        title: run.title,
        href: paths.queue,
        status: run.status,
        next: `${runStatusCopy[run.status].next} Open Queue, then open the run.`,
        person: run.requester.name,
        createdAt: run.createdAt,
        tone: runStatusCopy[run.status].tone,
      });
    }
    return next;
  }, [can, currentUser.name, factoryRuns, specs]);

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow={`${currentUser.name} · Inbox`}
          title="What needs you"
          description="Requirements and factory runs waiting on a person."
          actions={
            <Button variant="outline" nativeButton={false} render={<Link href={paths.newRequirement} />}>
              <PenLine className="size-4" aria-hidden="true" />
              Write requirements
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
                Factory-run items open Queue first. Then open the run from Queue.
              </p>
            </div>
            <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={paths.queue} />}>
              Open queue
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>
          </div>

          {items.length === 0 ? (
            <EmptyState
              illustration={<EmptyInboxArt />}
              title="Nothing is waiting on you"
              description="Write a requirement, approve it, then request a factory run."
              action={
                <Button nativeButton={false} render={<Link href={paths.newRequirement} />}>
                  <PenLine className="size-4" aria-hidden="true" />
                  Write requirements
                </Button>
              }
            />
          ) : (
            <ul className="overflow-hidden rounded-xl border border-border bg-card">
              {items.map((item, index) => (
                <li key={item.id} className={cn(index > 0 && "border-t border-border")}>
                  <Link
                    href={item.href}
                    className="group relative flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-accent/40"
                  >
                    <span
                      className={cn("absolute inset-y-0 left-0 w-0.5", runToneRail(item.tone))}
                      aria-hidden="true"
                    />
                    <div className="flex min-w-0 items-center gap-3 pl-1">
                      <PersonAvatar name={item.person} className="size-8 text-xs" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-medium">{item.title}</span>
                          <StatusBadge status={item.status} />
                        </div>
                        <p className="mt-0.5 truncate text-sm text-muted-foreground">{item.next}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <RelativeTime iso={item.createdAt} />
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </PageTemplate>
  );
}
