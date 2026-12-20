import { formatDurationMs, flattenSpanTree } from "@/lib/trace";
import type { Span, Trace } from "@/lib/types";
import { cn } from "@/lib/utils";

function barTone(span: Span): string {
  if (span.status.code === "ERROR") return "bg-red-500/80";
  if (span.status.code === "UNSET") return "bg-sky-500/80";
  if (span.kind === "CLIENT") return "bg-copper/80";
  if (span.kind === "SERVER") return "bg-primary/80";
  return "bg-foreground/35";
}

export function TraceWaterfall({
  trace,
  selectedId,
  onSelect,
}: {
  trace: Trace;
  selectedId: string | null;
  onSelect: (spanId: string) => void;
}) {
  const nodes = flattenSpanTree(trace.spans);
  const startMs = new Date(trace.startTime).getTime();
  const totalMs = Math.max(trace.durationMs ?? 1, 1);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-0">
        <div className="mb-2 grid grid-cols-[minmax(14rem,1.2fr)_minmax(8rem,1fr)_4.5rem] gap-3 px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          <span>Span</span>
          <span>Timeline</span>
          <span className="text-right">Duration</span>
        </div>
        <ul className="space-y-0.5" role="listbox" aria-label="Trace spans">
          {nodes.map(({ span, depth }) => {
            const offsetMs = Math.max(0, new Date(span.startTime).getTime() - startMs);
            const widthMs = Math.max(span.durationMs ?? 1, 1);
            const left = Math.min(100, (offsetMs / totalMs) * 100);
            const width = Math.max(0.8, Math.min(100 - left, (widthMs / totalMs) * 100));
            const selected = selectedId === span.spanId;

            return (
              <li key={span.spanId}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => onSelect(span.spanId)}
                  className={cn(
                    "grid w-full grid-cols-[minmax(14rem,1.2fr)_minmax(8rem,1fr)_4.5rem] items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors",
                    selected ? "bg-accent" : "hover:bg-muted/70"
                  )}
                >
                  <span
                    className="flex min-w-0 items-center gap-2"
                    style={{ paddingLeft: `${depth * 12}px` }}
                  >
                    <span
                      className={cn("size-1.5 shrink-0 rounded-full", barTone(span))}
                      aria-hidden="true"
                    />
                    <span className="truncate font-mono text-[12px]">{span.name}</span>
                    <span className="shrink-0 text-[10px] tracking-wide text-muted-foreground uppercase">
                      {span.kind}
                    </span>
                  </span>
                  <span className="relative h-5 rounded-sm bg-muted/70">
                    <span
                      className={cn("absolute inset-y-0.5 rounded-sm", barTone(span))}
                      style={{ left: `${left}%`, width: `${width}%` }}
                    />
                  </span>
                  <span className="text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                    {formatDurationMs(span.durationMs)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
