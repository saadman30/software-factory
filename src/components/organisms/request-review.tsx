import { useMemo, useState } from "react";
import { Check, MessageSquareWarning } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/atoms/ui/button";
import { Textarea } from "@/components/atoms/ui/textarea";
import { Badge } from "@/components/atoms/ui/badge";
import { Markdown } from "@/components/molecules/markdown";
import { MonacoDiff } from "@/components/atoms/monaco-diff";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";
import { VerifyMatrix } from "@/components/organisms/verify-matrix";
import { useFactory } from "@/providers/factory-provider";
import { useRuns } from "@/providers/runs-provider";
import { buildRunOps } from "@/lib/ops";
import { riskForRun } from "@/lib/ops";
import { criterionDeltasFor, criterionRollup, resultForCriterion } from "@/lib/spec";
import { previewPublish } from "@/lib/knowledge";
import { paths } from "@/lib/paths";
import { Link } from "@/components/atoms/link";
import type { Run } from "@/lib/types";
import { cn } from "@/lib/utils";

export function RequestReview({
  run,
  siblings,
  canMerge,
}: {
  run: Run;
  siblings: Run[];
  canMerge: boolean;
}) {
  const ops = buildRunOps(run, siblings);
  const { comments, addComment, can, currentUser, decisions, saveDecision, recordAudit, factoryStopped } =
    useFactory();
  const {
    markMerged,
    requestChanges,
    recordDecision,
    mergeBlockReason,
    getSpecForRun,
    getKnowledgeArticle,
    runSpecTests,
    recordWaiver,
  } = useRuns();
  const linkedSpec = getSpecForRun(run.id);
  const living = linkedSpec?.basedOnArticleId
    ? getKnowledgeArticle(linkedSpec.basedOnArticleId)
    : undefined;
  const present = run.stages.find((stage) => stage.key === "present")?.present;
  const diffs = run.stages.find((stage) => stage.key === "generate")?.diffs ?? [];
  const attempts = run.stages.find((stage) => stage.key === "verify")?.verifyAttempts ?? [];
  const [selected, setSelected] = useState(diffs[0]?.path ?? "");
  const [viewed, setViewed] = useState<Record<string, boolean>>(() => readViewed(run.id));
  const [comment, setComment] = useState("");
  const [decision, setDecision] = useState(decisions[run.id] ?? "");
  const [confirm, setConfirm] = useState<"merge" | "changes" | null>(null);
  const file = diffs.find((item) => item.path === selected) ?? diffs[0];
  const fileComments = comments.filter((item) => item.runId === run.id);
  const reviewable = ["passed", "failed", "needs_human", "merged"].includes(run.status);

  const mergeBlockedReason = useMemo(() => {
    if (!can("merge")) return "Merge needs a developer or engineering lead.";
    if (factoryStopped) return "The factory is stopped.";
    if (run.status === "failed") return "Checks failed. Re-run or request changes first.";
    if (run.status === "needs_human" && !(decisions[run.id] || run.reviewerFeedback)) {
      return "Write the open decision before merging.";
    }
    if (riskForRun(run) === "high" && !can("merge_high_risk")) {
      return "High-risk merges need the engineering lead.";
    }
    if (!can("publish_knowledge")) return "Publishing the next spec version needs publish permission.";
    return mergeBlockReason(run.id);
  }, [can, decisions, factoryStopped, mergeBlockReason, run]);

  if (!reviewable && !present) {
    return (
      <p className="rounded-xl border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
        The pull request workspace opens after a local build report and verification are recorded.
      </p>
    );
  }

  function markViewed(path: string) {
    const next = { ...viewed, [path]: true };
    setViewed(next);
    sessionStorage.setItem(`viewed-${run.id}`, JSON.stringify(next));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Pull request</p>
          <h2 className="text-lg font-semibold">{present?.prTitle ?? run.title}</h2>
          <p className="text-sm text-muted-foreground">
            Required reviewer: {ops.requiredReviewer}. Signed in as {currentUser.name}.
          </p>
        </div>
        {run.status !== "merged" ? (
          <div className="flex flex-wrap gap-2">
            <Button disabled={!canMerge} onClick={() => setConfirm("merge")}>
              <Check className="size-3.5" /> Approve and merge
            </Button>
            <Button variant="outline" disabled={!can("review")} onClick={() => setConfirm("changes")}>
              <MessageSquareWarning className="size-3.5" /> Request changes
            </Button>
          </div>
        ) : (
          <Badge variant="outline">Merged</Badge>
        )}
      </div>
      {mergeBlockedReason ? (
        <p className="text-xs text-muted-foreground">{mergeBlockedReason}</p>
      ) : null}

      {linkedSpec ? (
        <section className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
          <p className="font-medium">Approved requirement</p>
          <p className="text-muted-foreground">
            Requirement {linkedSpec.id} revision {linkedSpec.approvedVersion ?? linkedSpec.version ?? "1"}
            {linkedSpec.basedOnArticleId
              ? ` · spec ${living?.title ?? linkedSpec.basedOnArticleId} @ ${linkedSpec.basedOnArticleVersion ?? living?.currentVersion}`
              : ""}
            {run.commitSha || linkedSpec.commitSha
              ? ` · tested commit ${run.commitSha ?? linkedSpec.commitSha}`
              : ""}
          </p>
          <p>
            <Link href={paths.requirement(linkedSpec.id)} className="font-medium text-primary hover:underline">
              Open requirement
            </Link>
          </p>
          {living ? (
            <div className="grid gap-3 lg:grid-cols-2">
              <div>
                <p className="font-medium">Current spec</p>
                <p className="mt-1 text-muted-foreground">{previewPublish(living, linkedSpec).current.howItWorks}</p>
              </div>
              <div>
                <p className="font-medium">Proposed next spec</p>
                <p className="mt-1 text-muted-foreground">{previewPublish(living, linkedSpec).next.howItWorks}</p>
              </div>
            </div>
          ) : linkedSpec.resultingHowItWorks ? (
            <p>Publish preview: {linkedSpec.resultingHowItWorks}</p>
          ) : null}
          {criterionDeltasFor(linkedSpec, living).length > 0 ? (
            <ul className="space-y-1 text-muted-foreground">
              {criterionDeltasFor(linkedSpec, living).map((delta) => {
                const criterion =
                  linkedSpec.acceptanceCriteria.find((item) => item.id === delta.criterionId) ??
                  living?.snapshot.acceptanceCriteria.find((item) => item.id === delta.criterionId);
                return (
                  <li key={`${delta.op}-${delta.criterionId}`}>
                    {delta.op} · {criterion?.then ?? delta.criterionId}
                  </li>
                );
              })}
            </ul>
          ) : null}
          <p className="text-muted-foreground">
            Criterion results: {criterionRollup(linkedSpec).passed} passed, {criterionRollup(linkedSpec).failed} failed,{" "}
            {criterionRollup(linkedSpec).notRun + criterionRollup(linkedSpec).missing} unverified.
          </p>
          <ul className="space-y-1">
            {linkedSpec.acceptanceCriteria.map((criterion) => (
              <li key={criterion.id} className="flex flex-wrap justify-between gap-2">
                <span>{criterion.then}</span>
                <span className="text-xs capitalize text-muted-foreground">{resultForCriterion(linkedSpec, criterion)}</span>
              </li>
            ))}
          </ul>
          {living &&
          linkedSpec.basedOnArticleVersion &&
          linkedSpec.basedOnArticleVersion !== living.currentVersion ? (
            <p className="text-amber-700 dark:text-amber-400">
              Spec moved from {linkedSpec.basedOnArticleVersion} to {living.currentVersion}. Rebase before publish.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => runSpecTests(linkedSpec.id, run.commitSha ?? `ff${run.id.replace(/\D/g, "") || "local"}`)}
            >
              Run named tests
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!can("review")}
              onClick={() =>
                recordWaiver(linkedSpec.id, "Named waiver recorded at review.", currentUser.name)
              }
            >
              Record named waiver
            </Button>
          </div>
          {linkedSpec.waiver ? (
            <p className="text-xs text-muted-foreground">
              Waiver by {linkedSpec.waiver.namedBy}: {linkedSpec.waiver.reason}
            </p>
          ) : null}
        </section>
      ) : null}

      {present ? (
        <section className="rounded-xl border border-border bg-card p-4">
          <Markdown source={present.prDescription} />
        </section>
      ) : null}

      {run.status === "needs_human" || ops.decisionRequired ? (
        <section className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/8 p-4">
          <h3 className="font-medium">Record the open decision</h3>
          <Textarea
            value={decision}
            onChange={(event) => setDecision(event.target.value)}
            rows={3}
            placeholder="Example: Public form lookups stay logged-out, and the query stays prepared."
          />
          <Button
            disabled={!can("review") || !decision.trim()}
            onClick={() => {
              saveDecision(run.id, decision);
              recordDecision(run.id, decision);
              recordAudit("Recorded decision", run.id, decision);
              toast.success("Decision saved");
            }}
          >
            Save decision
          </Button>
        </section>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <aside className="rounded-xl border border-border bg-card p-2">
          <p className="px-2 py-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            Files changed
          </p>
          {diffs.map((diff) => (
            <button
              key={diff.path}
              type="button"
              onClick={() => {
                setSelected(diff.path);
                markViewed(diff.path);
              }}
              className={cn(
                "mb-0.5 flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left font-mono text-[11px]",
                file?.path === diff.path ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted/50"
              )}
            >
              <span className="truncate">{diff.path}</span>
              {viewed[diff.path] ? <span className="text-[10px]">Viewed</span> : null}
            </button>
          ))}
        </aside>
        <div className="min-h-[28rem] overflow-hidden rounded-xl border border-border">
          {file ? (
            <MonacoDiff
              original={file.original}
              modified={file.modified}
              language={file.language === "plaintext" ? "plaintext" : file.language}
            />
          ) : (
            <p className="p-4 text-sm text-muted-foreground">No files in this change yet.</p>
          )}
        </div>
      </div>

      {attempts.length > 0 ? <VerifyMatrix attempts={attempts} /> : null}

      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <h3 className="font-medium">Conversation</h3>
        <Textarea
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          rows={3}
          placeholder={file ? `Comment on ${file.path}` : "Comment on this change"}
        />
        <Button
          disabled={!comment.trim() || !can("review")}
          onClick={() => {
            addComment({ runId: run.id, text: comment, file: file?.path });
            setComment("");
          }}
        >
          Add comment
        </Button>
        {!can("review") ? (
          <p className="text-xs text-muted-foreground">Review comments need a product, developer, or lead role.</p>
        ) : null}
        <ul className="space-y-2">
          {fileComments.length === 0 ? (
            <li className="text-sm text-muted-foreground">No comments yet.</li>
          ) : (
            fileComments.map((item) => (
              <li key={item.id} className="rounded-lg border border-border px-3 py-2 text-sm">
                <p className="font-medium">{item.author}</p>
                {item.file ? <p className="font-mono text-[11px] text-muted-foreground">{item.file}</p> : null}
                <p className="mt-1">{item.text}</p>
              </li>
            ))
          )}
        </ul>
      </section>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "merge" ? "Approve and merge this change?" : "Request changes?"}
        description={
          confirm === "merge"
            ? "This marks the factory run as merged in this preview and publishes the next spec version."
            : "This tells the factory the change is not ready."
        }
        confirmLabel={confirm === "merge" ? "Approve and merge" : "Request changes"}
        onOpenChange={(open) => !open && setConfirm(null)}
        onConfirm={() => {
          if (confirm === "merge") {
            markMerged(run.id);
            recordAudit(
              "Merged request",
              run.id,
              `${run.title} · spec ${linkedSpec?.id ?? "none"} v${linkedSpec?.version ?? "1"} · commit ${run.commitSha ?? linkedSpec?.commitSha ?? "untested"}`
            );
            toast.success("Merged in this preview");
          } else {
            requestChanges(run.id);
            recordAudit("Requested changes", run.id, run.title);
            toast.message("Changes requested");
          }
        }}
      />
    </div>
  );
}

function readViewed(runId: string): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(sessionStorage.getItem(`viewed-${runId}`) ?? "{}") as Record<string, boolean>;
  } catch {
    return {};
  }
}
