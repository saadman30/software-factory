import { FlaskConical } from "lucide-react";
import { PageBody, PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useFactory } from "@/components/factory/factory-provider";
import { formatPercent } from "@/lib/format";
import { Link } from "@/components/link";

export function EvalsPage() {
  const { evals, runEvals, insights, applyInsight, rollouts, setRolloutMode, promotePack, can } =
    useFactory();
  const scored = evals.filter((item) => item.candidate !== "pending");
  const passRate =
    scored.length === 0
      ? 0
      : scored.filter((item) => item.candidate === "pass" || (item.baseline === "fail" && item.candidate === "fail")).length /
        scored.length;
  const regressions = scored.filter((item) => item.baseline === "pass" && item.candidate === "fail").length;

  return (
    <>
      <PageHeader
        eyebrow="Factory setup"
        title="Evals"
        description="Replay golden FormFlow requests before a new instruction or rule pack becomes current."
        icon={<FlaskConical className="size-5" aria-hidden="true" />}
        actions={
          <Button disabled={!can("run_evals")} onClick={runEvals}>
            Replay golden requests
          </Button>
        }
      />
      <PageBody>
        <div className="grid gap-3 sm:grid-cols-3">
          <Summary label="Expected outcomes met" value={formatPercent(passRate)} />
          <Summary label="Regressions" value={String(regressions)} />
          <Summary
            label="Open feedback"
            value={String(insights.filter((item) => item.status === "open").length)}
          />
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Pack rollout</h2>
          {rollouts.map((rollout) => (
            <div key={rollout.pack} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium capitalize">{rollout.pack}</p>
                  <p className="text-sm text-muted-foreground">
                    Current v{rollout.current} · candidate v{rollout.candidate} · eval{" "}
                    {formatPercent(rollout.evalPassRate)}
                  </p>
                </div>
                <Badge variant="outline" className="capitalize">
                  {rollout.mode}
                </Badge>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={!can("promote_pack")} onClick={() => setRolloutMode(rollout.pack, "shadow")}>
                  Shadow
                </Button>
                <Button size="sm" variant="outline" disabled={!can("promote_pack")} onClick={() => setRolloutMode(rollout.pack, "canary")}>
                  Canary 20%
                </Button>
                <Button size="sm" disabled={!can("promote_pack")} onClick={() => promotePack(rollout.pack)}>
                  Promote candidate
                </Button>
              </div>
            </div>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Golden requests</h2>
          <ul className="overflow-hidden rounded-xl border border-border bg-card">
            {evals.map((item, index) => (
              <li key={item.id} className={index > 0 ? "border-t border-border" : ""}>
                <div className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/runs/${item.requestId}`} className="font-medium hover:underline">
                      {item.title}
                    </Link>
                    <div className="flex gap-2">
                      <Badge variant="outline">Now {item.baseline}</Badge>
                      <Badge variant="outline">Candidate {item.candidate}</Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Pass@3 {formatPercent(item.passAt3)} · {item.notes}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Reviewer feedback to apply</h2>
          {insights.map((insight) => (
            <div key={insight.id} className="rounded-xl border border-border bg-card p-4">
              <p className="font-medium capitalize">{insight.suggestedTarget}</p>
              <p className="mt-1 text-sm">{insight.note}</p>
              <p className="mt-1 text-sm text-muted-foreground">{insight.suggestion}</p>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  disabled={insight.status === "applied" || !can("promote_pack")}
                  onClick={() => applyInsight(insight.id)}
                >
                  {insight.status === "applied" ? "Applied" : "Apply suggestion"}
                </Button>
                <Button size="sm" variant="outline" nativeButton={false} render={<Link href={`/runs/${insight.runId}?tab=review`} />}>
                  Open review
                </Button>
              </div>
            </div>
          ))}
        </section>
      </PageBody>
    </>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}
