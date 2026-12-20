import { useEffect, useState } from "react";
import { Pause, Play, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/atoms/ui/button";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";
import { formatDuration } from "@/lib/status";
import { factoryNowMs } from "@/lib/clock";
import { stageCopy } from "@/lib/copy";
import type { Run } from "@/lib/types";
import { useFactory } from "@/providers/factory-provider";
import { useRuns } from "@/providers/runs-provider";

const LIVE = ["clarifying", "planning", "generating", "verifying"];

function formatElapsed(sec: number) {
  if (sec < 3600) return formatDuration(sec);
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

export function LiveRunPanel({ run }: { run: Run }) {
  const { can, recordAudit } = useFactory();
  const { pauseRun, resumeRun, cancelRun } = useRuns();
  const [confirm, setConfirm] = useState(false);
  const [elapsed, setElapsed] = useState(() =>
    Math.max(0, Math.round((factoryNowMs() - new Date(run.createdAt).getTime()) / 1000))
  );

  useEffect(() => {
    if (!LIVE.includes(run.status) && run.status !== "paused") return;
    const timer = window.setInterval(() => {
      setElapsed(Math.max(0, Math.round((factoryNowMs() - new Date(run.createdAt).getTime()) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [run.createdAt, run.status]);

  if (!LIVE.includes(run.status) && run.status !== "paused") return null;

  const stage = run.stages.find((item) => item.key === run.currentStage);
  const logs = stage?.logs?.length ? stage.logs : [`[${stageCopy[run.currentStage].short}] working…`];

  return (
    <section className="space-y-3 rounded-xl border border-sky-500/30 bg-sky-500/8 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">
            {run.status === "paused" ? "Paused" : "Live"} · {stageCopy[run.currentStage].label}
          </p>
          <p className="text-xs text-muted-foreground">Elapsed {formatElapsed(elapsed)}</p>
        </div>
        {can("operate_queue") ? (
          <div className="flex flex-wrap gap-2">
            {run.status === "paused" ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  resumeRun(run.id);
                  recordAudit("Resumed request", run.id, "Live run resume");
                }}
              >
                <Play className="size-3.5" /> Resume
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  pauseRun(run.id);
                  recordAudit("Paused request", run.id, "Live run pause");
                }}
              >
                <Pause className="size-3.5" /> Pause
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setConfirm(true)}>
              <X className="size-3.5" /> Cancel
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Pause and cancel need an engineering role.</p>
        )}
      </div>
      <ol className="max-h-48 space-y-1 overflow-y-auto rounded-lg bg-background/70 p-3 font-mono text-xs">
        {logs.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <ConfirmDialog
        open={confirm}
        title="Cancel this request?"
        description="The factory will stop this run. You can still open the request afterward."
        confirmLabel="Cancel request"
        tone="destructive"
        onOpenChange={setConfirm}
        onConfirm={() => {
          cancelRun(run.id);
          recordAudit("Cancelled request", run.id, "Live run cancel");
          toast.message("Request cancelled");
        }}
      />
    </section>
  );
}
