import { useEffect, useState } from "react";
import { formatDuration } from "@/lib/status";
import { factoryNowMs } from "@/lib/clock";
import { stageCopy } from "@/lib/copy";
import type { Run } from "@/lib/types";

const LIVE = ["clarifying", "planning", "generating", "verifying"];

function formatElapsed(sec: number) {
  if (sec < 3600) return formatDuration(sec);
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

export function LiveRunPanel({ run }: { run: Run }) {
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
      <div>
        <p className="text-sm font-medium">
          {run.status === "paused" ? "Paused" : "Live"} · {stageCopy[run.currentStage].label}
        </p>
        <p className="text-xs text-muted-foreground">Elapsed {formatElapsed(elapsed)}</p>
      </div>
      <ol className="max-h-48 space-y-1 overflow-y-auto rounded-lg bg-background/70 p-3 font-mono text-xs">
        {logs.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
    </section>
  );
}
