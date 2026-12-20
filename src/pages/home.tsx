import { useMemo } from "react";
import { Link } from "@/components/atoms/link";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  FilePen,
  Loader,
  Inbox,
  ListOrdered,
  MessageSquareText,
  PenLine,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/atoms/ui/button";
import { Card, CardContent } from "@/components/atoms/ui/card";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { StatusBadge } from "@/components/molecules/status-badge";
import { RoleBadge } from "@/components/molecules/role-badge";
import { PersonAvatar } from "@/components/atoms/person-avatar";
import { IconTile } from "@/components/atoms/icon-tile";
import { EmptyInboxArt, HomeHeroArt } from "@/components/atoms/illustrations";
import { EmptyState } from "@/components/molecules/empty-state";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { useRuns } from "@/providers/runs-provider";
import { getPlugin } from "@/lib/data";
import { product, runBucket, runStatusCopy, stageCopy } from "@/lib/copy";
import { RelativeTime } from "@/components/atoms/relative-time";
import { runToneRail, runToneTile, stageIcon } from "@/lib/visuals";
import { useTabParam } from "@/hooks/use-tab-param";
import { groupRequests } from "@/lib/requests";
import { RunHistoryDots } from "@/components/organisms/run-history";
import { cn } from "@/lib/utils";
import { useFactory } from "@/providers/factory-provider";

const homeTabs = ["inbox", "activity", "guide"] as const;
type HomeTab = (typeof homeTabs)[number];

const steps = [
  {
    icon: MessageSquareText,
    title: "Describe the change",
    body: "Start from a current Knowledge spec, or write what people see today and what they should see after.",
  },
  {
    icon: ShieldCheck,
    title: "Approve the plan",
    body: "The factory asks questions and writes a plan. A person approves that plan before any code is written.",
  },
  {
    icon: CheckCircle2,
    title: "You review, merge, and release",
    body: "When checks pass, you read the pull request, merge, then ship or roll back from Releases.",
  },
];

export function HomePage() {
  const { runs } = useRuns();
  const { notifications, unreadCount, factoryStopped, currentUser, intake } = useFactory();
  const plugin = getPlugin();
  const [tab, setTab] = useTabParam(homeTabs, "inbox");
  const requests = useMemo(() => groupRequests(runs), [runs]);
  const latestRuns = useMemo(() => requests.map((request) => request.latest), [requests]);

  const needsYou = requests.filter((request) => runBucket(request.latest.status) === "needs_you");
  const inProgress = latestRuns.filter((run) => runBucket(run.status) === "in_progress");
  const failed = latestRuns.filter((run) => run.status === "failed");
  const drafts = latestRuns.filter((run) => run.status === "draft" || run.status === "ready");

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow={`${plugin.name} · ${product.name}`}
          title="What would you like to change?"
          description={product.tagline}
          media={<HomeHeroArt />}
          actions={
            <>
              <Button size="lg" className="h-10" nativeButton={false} render={<Link href="/new" />}>
                <PenLine className="size-4" aria-hidden="true" />
                Describe a change
              </Button>
            </>
          }
        />
      }
    >
        <SegmentTabs
          value={tab}
          onValueChange={(next) => setTab(next as HomeTab)}
          items={[
            { value: "inbox", label: "Inbox", count: needsYou.length },
            { value: "activity", label: "Activity", count: requests.length },
            { value: "guide", label: "How it works" },
          ]}
        >
          <SegmentPanel value="inbox" className="space-y-6">
            {factoryStopped ? (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm">
                The factory is stopped. Open Governance to start it again.
              </div>
            ) : null}
            <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
              Signed in as <span className="font-medium">{currentUser.name}</span>. {unreadCount} unread
              notice{unreadCount === 1 ? "" : "s"}. {intake.length} incoming ticket
              {intake.length === 1 ? "" : "s"} waiting.
            </div>
            <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Request summary">
              <SummaryChip
                href="/runs?filter=needs_you"
                label="Needs you"
                value={needsYou.length}
                icon={UserRound}
                tone="amber"
              />
              <SummaryChip
                href="/runs?filter=in_progress"
                label="In progress"
                value={inProgress.length}
                icon={Loader}
                tone="sky"
              />
              <SummaryChip
                href="/runs?filter=failed"
                label="Failed checks"
                value={failed.length}
                icon={CircleAlert}
                tone="red"
              />
              <SummaryChip
                href="/runs?filter=drafts"
                label="Drafts"
                value={drafts.length}
                icon={FilePen}
                tone="primary"
              />
            </section>
            <section className="grid gap-3 md:grid-cols-2">
              <Link href="/incoming" className="surface-card flex items-center gap-3 px-4 py-3 hover-surface">
                <IconTile>
                  <Inbox className="size-4" aria-hidden="true" />
                </IconTile>
                <div>
                  <p className="font-medium">Incoming tickets</p>
                  <p className="text-sm text-muted-foreground">Turn email, support, or GitHub into a request.</p>
                </div>
              </Link>
              <Link href="/queue" className="surface-card flex items-center gap-3 px-4 py-3 hover-surface">
                <IconTile>
                  <ListOrdered className="size-4" aria-hidden="true" />
                </IconTile>
                <div>
                  <p className="font-medium">Factory queue</p>
                  <p className="text-sm text-muted-foreground">Pause, resume, or cancel work that is already running.</p>
                </div>
              </Link>
            </section>
            {notifications.filter((item) => item.unread).length > 0 ? (
              <section className="space-y-2">
                <h2 className="text-lg font-semibold">Notices</h2>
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
                  <h2 id="attention-heading" className="text-xl font-semibold tracking-tight">
                    Needs your attention
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    These requests cannot move forward without a person.
                  </p>
                </div>
                <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/runs?filter=needs_you" />}>
                  View all
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Button>
              </div>

              {needsYou.length === 0 ? (
                <EmptyState
                  illustration={<EmptyInboxArt />}
                  title="Nothing is waiting on you"
                  description="You can describe a new change whenever you are ready."
                />
              ) : (
                <ul className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
                  {needsYou.slice(0, 6).map((request, index) => {
                    const run = request.latest;
                    const tone = runStatusCopy[run.status].tone;
                    return (
                      <li key={request.requestId} className={cn(index > 0 && "border-t border-border")}>
                        <Link
                          href={`/runs/${run.id}`}
                          className="group relative flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-accent/40"
                        >
                          <span
                            className={cn("absolute inset-y-0 left-0 w-0.5", runToneRail(tone))}
                            aria-hidden="true"
                          />
                          <div className="flex min-w-0 items-center gap-3 pl-1">
                            <PersonAvatar name={run.requester.name} className="size-9 text-xs" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate font-medium">{run.title}</span>
                                <StatusBadge status={run.status} />
                              </div>
                              <p className="mt-0.5 truncate text-sm text-muted-foreground">
                                {runStatusCopy[run.status].next}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <span>{run.requester.name}</span>
                                <RoleBadge role={run.requester.role} />
                                <span aria-hidden="true">·</span>
                                <RelativeTime iso={run.createdAt} />
                                {request.runs.length > 1 ? (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <RunHistoryDots runs={request.runs} />
                                  </>
                                ) : null}
                              </div>
                            </div>
                          </div>
                          <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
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
              <div>
                <h2 className="text-xl font-semibold tracking-tight">Recent requests</h2>
                <p className="text-sm text-muted-foreground">
                  The latest work moving through the factory.
                </p>
              </div>
              <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/runs" />}>
                All requests
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
            <ul className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
              {requests.slice(0, 8).map((request, index) => {
                const run = request.latest;
                const StageIcon = stageIcon[run.currentStage];
                const tone = runStatusCopy[run.status].tone;
                return (
                  <li key={request.requestId} className={cn(index > 0 && "border-t border-border")}>
                    <Link
                      href={`/runs/${run.id}`}
                      className="relative flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-accent/40"
                    >
                      <span
                        className={cn("absolute inset-y-0 left-0 w-0.5", runToneRail(tone))}
                        aria-hidden="true"
                      />
                      <div className="flex min-w-0 items-center gap-3 pl-1">
                        <IconTile
                          tone={runToneTile(tone)}
                          className="size-9"
                        >
                          <StageIcon className="size-3.5" aria-hidden="true" />
                        </IconTile>
                        <div className="min-w-0">
                          <div className="truncate font-medium">{run.title}</div>
                          <div className="text-xs text-muted-foreground">
                            {stageCopy[run.currentStage].label} · <RelativeTime iso={run.createdAt} />
                            {request.runs.length > 1 ? ` · ${request.runs.length} runs` : ""}
                          </div>
                        </div>
                      </div>
                      <StatusBadge status={run.status} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </SegmentPanel>

          <SegmentPanel value="guide" className="space-y-4">
            <section aria-labelledby="how-it-works" className="grid gap-3 md:grid-cols-3">
              <h2 id="how-it-works" className="sr-only">
                How the factory works
              </h2>
              {steps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <Card key={step.title} size="sm">
                    <CardContent className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <IconTile className="size-10">
                          <Icon className="size-4" aria-hidden="true" />
                        </IconTile>
                        <span className="font-mono text-sm text-copper">{String(index + 1).padStart(2, "0")}</span>
                      </div>
                      <h3 className="text-lg font-semibold tracking-tight">{step.title}</h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {step.body}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </section>

            <Card>
              <CardContent className="flex flex-col gap-3 py-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <IconTile tone="muted">
                    <ClipboardList className="size-4" aria-hidden="true" />
                  </IconTile>
                  <div>
                    <h2 className="font-medium">Learn FormFlow first?</h2>
                    <p className="text-sm text-muted-foreground">
                      Open a current spec to learn FormFlow, write a new change spec, and run it through the factory.
                    </p>
                  </div>
                </div>
                <Button variant="outline" nativeButton={false} render={<Link href="/knowledge" />}>
                  Open Knowledge
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex flex-col gap-3 py-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <IconTile tone="muted">
                    <ClipboardList className="size-4" aria-hidden="true" />
                  </IconTile>
                  <div>
                    <h2 className="font-medium">Need tighter requirements first?</h2>
                    <p className="text-sm text-muted-foreground">
                      Write the goal, scope, acceptance criteria, and tests on the request, then send it to the factory.
                    </p>
                  </div>
                </div>
                <Button variant="outline" nativeButton={false} render={<Link href="/new/requirements" />}>
                  Write requirements first
                </Button>
              </CardContent>
            </Card>
          </SegmentPanel>
        </SegmentTabs>
    </PageTemplate>
  );
}

function SummaryChip({
  href,
  label,
  value,
  icon: Icon,
  tone,
}: {
  href: string;
  label: string;
  value: number;
  icon: typeof UserRound;
  tone: "amber" | "sky" | "red" | "primary";
}) {
  return (
    <Link
      href={href}
      className="surface-card group relative overflow-hidden px-4 py-4 hover-surface"
    >
      <div className="flex items-start justify-between gap-3">
        <IconTile tone={tone} className="size-9">
          <Icon className="size-4" aria-hidden="true" />
        </IconTile>
        <span className="text-3xl font-semibold tabular-nums tracking-tight">
          {value}
        </span>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{label}</p>
    </Link>
  );
}
