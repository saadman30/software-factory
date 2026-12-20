import { useMemo } from "react";
import { Link } from "@/components/atoms/link";
import { ArrowRight, PenLine } from "lucide-react";
import { Button } from "@/components/atoms/ui/button";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { StatusBadge } from "@/components/molecules/status-badge";
import { PersonAvatar } from "@/components/atoms/person-avatar";
import { EmptyInboxArt } from "@/components/atoms/illustrations";
import { EmptyState } from "@/components/molecules/empty-state";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { useRuns } from "@/providers/runs-provider";
import { runStatusCopy, stageCopy } from "@/lib/copy";
import { RelativeTime } from "@/components/atoms/relative-time";
import { useTabParam } from "@/hooks/use-tab-param";
import { groupRequests } from "@/lib/requests";
import { cn } from "@/lib/utils";
import { useFactory } from "@/providers/factory-provider";
import { personNeedsRun, sortInbox } from "@/lib/inbox";
import { buildRunOps, slaLabel } from "@/lib/ops";
import { paths, requestHref } from "@/lib/paths";
import { PluginScope } from "@/components/molecules/plugin-scope";
import { runToneRail } from "@/lib/visuals";

const homeTabs = ["inbox", "activity", "guide"] as const;
type HomeTab = (typeof homeTabs)[number];

const steps = [
  {
    title: "Describe the change",
    body: "Start from a current Knowledge spec, or write what people see today and what they should see after.",
  },
  {
    title: "Approve the plan",
    body: "The factory asks questions and writes a plan. A person approves that plan before any code is written.",
  },
  {
    title: "You review, merge, and release",
    body: "When checks pass, you read the pull request, merge, then ship or roll back from Releases.",
  },
];

export function HomePage() {
  return (
    <PluginScope title="Inbox">
      <HomeInbox />
    </PluginScope>
  );
}

function HomeInbox() {
  const { runs } = useRuns();
  const { notifications, unreadCount, factoryStopped, currentUser, intake } = useFactory();
  const [tab, setTab] = useTabParam(homeTabs, "inbox");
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
      <SegmentTabs
        value={tab}
        onValueChange={(next) => setTab(next as HomeTab)}
        items={[
          { value: "inbox", label: "Inbox", count: inbox.length },
          { value: "activity", label: "Activity", count: requests.length },
          { value: "guide", label: "How it works" },
        ]}
      >
        <SegmentPanel value="inbox" className="space-y-4">
          {factoryStopped ? (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm">
              The factory is stopped. Open Governance to start it again.
            </div>
          ) : null}
          <p className="text-sm text-muted-foreground">
            Signed in as {currentUser.name}. {unreadCount} unread{" "}
            {unreadCount === 1 ? "notice" : "notices"}. {intake.length} incoming{" "}
            {intake.length === 1 ? "signal" : "signals"}.
          </p>

          {notifications.filter((item) => item.unread).length > 0 ? (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold">Notices for you</h2>
              {notifications
                .filter((item) => item.unread)
                .map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="block rounded-xl border border-border bg-card px-4 py-3 hover:bg-accent/40"
                  >
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-muted-foreground">{item.body}</p>
                  </Link>
                ))}
            </section>
          ) : null}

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
                description="You can describe a new change whenever you are ready."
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
        </SegmentPanel>

        <SegmentPanel value="activity" className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">Recent requests</h2>
            <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={paths.requests} />}>
              All requests
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
          <ul className="overflow-hidden rounded-xl border border-border bg-card">
            {requests.slice(0, 8).map((request, index) => {
              const run = request.latest;
              return (
                <li key={request.requestId} className={cn(index > 0 && "border-t border-border")}>
                  <Link
                    href={requestHref(run.id)}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-accent/40"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium">{run.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {stageCopy[run.currentStage].label} · <RelativeTime iso={run.createdAt} />
                      </div>
                    </div>
                    <StatusBadge status={run.status} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </SegmentPanel>

        <SegmentPanel value="guide" className="grid gap-3 md:grid-cols-3">
          {steps.map((step, index) => (
            <div key={step.title} className="rounded-xl border border-border bg-card p-4">
              <p className="font-mono text-sm text-copper">{String(index + 1).padStart(2, "0")}</p>
              <h3 className="mt-2 font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
            </div>
          ))}
        </SegmentPanel>
      </SegmentTabs>
    </PageTemplate>
  );
}
