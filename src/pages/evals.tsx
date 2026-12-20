import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { StatCard } from "@/components/molecules/stat-card";
import { Button } from "@/components/atoms/ui/button";
import { Badge } from "@/components/atoms/ui/badge";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";
import { useFactory } from "@/providers/factory-provider";
import { useRuns } from "@/providers/runs-provider";
import { formatPercent } from "@/lib/format";
import { Link } from "@/components/atoms/link";
import { LockedPage } from "@/components/molecules/locked-page";
import { requestHref } from "@/lib/paths";

export function EvalsPage() {
  const { can } = useFactory();
  if (!can("run_evals") && !can("promote_pack")) {
    return (
      <LockedPage
        title="Evals are locked"
        reason="Replaying golden requests and promoting packs needs an engineering role."
      />
    );
  }
  return <EvalsBody />;
}

function EvalsBody() {
  const { evals, runEvals, insights, applyInsight, rollouts, setRolloutMode, promotePack, can } =
    useFactory();
  const { promoteDecision, getRunById } = useRuns();
  const [promote, setPromote] = useState<"instructions" | "rules" | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const pending = evals.filter((item) => item.candidate === "pending");
  const scored = evals.filter((item) => item.candidate !== "pending");
  const passRate =
    scored.length === 0
      ? 0
      : scored.filter((item) => item.candidate === "pass" || (item.baseline === "fail" && item.candidate === "fail")).length /
        scored.length;
  const regressions = scored.filter((item) => item.baseline === "pass" && item.candidate === "fail").length;
  const suiteReady = pending.length === 0 && regressions === 0;
  const previewInsight = insights.find((item) => item.id === preview);

  return (
    <PageTemplate
      header={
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
      }
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <StatCard label="Scored pass rate" value={formatPercent(passRate)} hint={`${scored.length} scored`} />
        <StatCard label="Pending" value={String(pending.length)} hint="Not counted in the score" />
        <StatCard label="Regressions" value={String(regressions)} />
        <StatCard
          label="Open feedback"
          value={String(insights.filter((item) => item.status === "open").length)}
        />
      </div>
      {!suiteReady ? (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          Promote stays closed until every golden request is scored and regressions are zero.
        </p>
      ) : null}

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
              <Button
                size="sm"
                disabled={!can("promote_pack") || !suiteReady}
                onClick={() => setPromote(rollout.pack)}
              >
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
                  <Link href={requestHref(item.requestId)} className="font-medium hover:underline">
                    {item.title}
                  </Link>
                  <div className="flex gap-2">
                    <Badge variant="outline">Now {item.baseline}</Badge>
                    <Badge variant="outline">Candidate {item.candidate}</Badge>
                  </div>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pass@3 {formatPercent(item.passAt3)} · {item.notes}
                  {item.livingSpecId
                    ? ` · living spec ${item.livingSpecId} @ ${item.livingSpecVersion}`
                    : ""}
                  {item.changeSpecId ? ` · change spec ${item.changeSpecId} v${item.changeSpecVersion}` : ""}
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
                onClick={() => setPreview(insight.id)}
              >
                {insight.status === "applied" ? "Applied" : "Preview pack change"}
              </Button>
              <Button size="sm" variant="outline" nativeButton={false} render={<Link href={requestHref(insight.runId, { tab: "review" })} />}>
                Open review
              </Button>
            </div>
          </div>
        ))}
      </section>

      <ConfirmDialog
        open={promote !== null}
        title="Promote this candidate pack?"
        description="The candidate becomes the current pack for new factory runs."
        confirmLabel="Promote candidate"
        onOpenChange={(open) => !open && setPromote(null)}
        onConfirm={() => {
          if (promote) promotePack(promote);
        }}
      />
      <ConfirmDialog
        open={previewInsight != null}
        title="Apply this pack change?"
        description={
          previewInsight
            ? `${previewInsight.suggestedTarget}: ${previewInsight.suggestion}`
            : ""
        }
        confirmLabel="Apply suggestion"
        onOpenChange={(open) => !open && setPreview(null)}
        onConfirm={() => {
          if (!previewInsight) return;
          if (previewInsight.suggestedTarget === "knowledge") {
            const run = getRunById(previewInsight.runId);
            promoteDecision(
              run?.basedOnArticleId ?? "kb-entry-lookup",
              "Public lookup authorization",
              previewInsight.suggestion
            );
          }
          applyInsight(previewInsight.id);
        }}
      />
    </PageTemplate>
  );
}
