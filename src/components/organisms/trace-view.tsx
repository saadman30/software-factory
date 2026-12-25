import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Link } from "@/components/atoms/link";
import { Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/atoms/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/ui/card";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { formatCount, formatDateTime } from "@/lib/format";
import { correlatedLogs, formatDurationMs, toOtlpJson } from "@/lib/trace";
import type { Trace } from "@/lib/types";
import { SpanInspector } from "@/components/organisms/span-inspector";
import { SpanStatusBadge } from "@/components/molecules/span-status-badge";
import { TraceWaterfall } from "@/components/organisms/trace-waterfall";

type TraceTab = "waterfall" | "logs" | "resource";

async function copyText(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  } catch {
    toast.error(`Could not copy ${label.toLowerCase()}`);
  }
}

export function TraceView({
  trace,
  compact = false,
}: {
  trace: Trace;
  compact?: boolean;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("traceTab");
  const tab: TraceTab =
    tabParam === "logs" || tabParam === "resource" || tabParam === "waterfall"
      ? tabParam
      : "waterfall";
  function setTab(next: TraceTab) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        if (next === "waterfall") params.delete("traceTab");
        else params.set("traceTab", next);
        return params;
      },
      { replace: true }
    );
  }
  const [selectedId, setSelectedId] = useState<string | null>(trace.rootSpanId);
  const selected = trace.spans.find((span) => span.spanId === selectedId) ?? trace.spans[0];
  const logs = useMemo(() => correlatedLogs(trace), [trace]);
  const errorCount = trace.spans.filter((span) => span.status.code === "ERROR").length;

  function downloadOtlp() {
    const blob = new Blob([JSON.stringify(toOtlpJson(trace), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${trace.traceId}.otlp.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {compact ? (
              <h2 className="text-base font-semibold tracking-tight">Factory trace</h2>
            ) : (
              <h1 className="text-pretty-heading text-3xl font-semibold tracking-tight">
                {trace.name}
              </h1>
            )}
            <SpanStatusBadge status={trace.status.code} />
          </div>
          <p className="font-mono text-xs break-all text-muted-foreground">{trace.traceId}</p>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span>{trace.spans.length} spans</span>
            <span>{formatDurationMs(trace.durationMs)}</span>
            <span>{formatCount(errorCount, "error")}</span>
            <span>{formatDateTime(trace.startTime)}</span>
          </div>
        </div>
        <div className="flex max-w-full flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => copyText(trace.traceId, "Trace ID")}
          >
            <Copy className="size-3.5" aria-hidden="true" />
            Copy trace ID
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => copyText(trace.traceparent, "traceparent")}
          >
            <Copy className="size-3.5" aria-hidden="true" />
            Copy traceparent
          </Button>
          <Button variant="outline" size="sm" onClick={downloadOtlp}>
            <Download className="size-3.5" aria-hidden="true" />
            OTLP JSON
          </Button>
          {compact ? (
            <Button size="sm" nativeButton={false} render={<Link href={`/traces/${trace.traceId}`} />}>
              Open full trace
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={`/queue/${trace.runId}?tab=trace`} />}
            >
              Open factory run
            </Button>
          )}
        </div>
      </div>

      <SegmentTabs
        value={tab}
        onValueChange={(next) => setTab(next as TraceTab)}
        items={[
          { value: "waterfall", label: "Waterfall" },
          { value: "logs", label: "Logs", count: logs.length },
          { value: "resource", label: "Resource" },
        ]}
      >
        <SegmentPanel value="waterfall">
          <div className="grid gap-4 2xl:grid-cols-[minmax(0,1.45fr)_minmax(20rem,0.75fr)]">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Span waterfall</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Parent spans contain child work. Select a span to inspect attributes, events, and links.
                </p>
              </CardHeader>
              <CardContent>
                <TraceWaterfall
                  trace={trace}
                  selectedId={selected?.spanId ?? null}
                  onSelect={setSelectedId}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Span details</CardTitle>
              </CardHeader>
              <CardContent>
                {selected ? <SpanInspector trace={trace} span={selected} /> : null}
              </CardContent>
            </Card>
          </div>
        </SegmentPanel>

        <SegmentPanel value="logs">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Correlated logs</CardTitle>
              <p className="text-sm text-muted-foreground">
                Each line carries the W3C trace ID and the span that emitted it.
              </p>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <p className="text-sm text-muted-foreground">No logs were recorded on this trace.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[40rem] text-left text-[12px]">
                    <thead className="text-[11px] tracking-wide text-muted-foreground uppercase">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Time</th>
                        <th className="py-2 pr-3 font-medium">Level</th>
                        <th className="py-2 pr-3 font-medium">Span</th>
                        <th className="py-2 font-medium">Message</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.map((log, index) => (
                        <tr key={`${log.spanId}-${index}`} className="border-t border-border align-top">
                          <td className="py-2 pr-3 font-mono whitespace-nowrap text-muted-foreground">
                            {formatDateTime(log.timestamp)}
                          </td>
                          <td className="py-2 pr-3 font-mono">{log.severity}</td>
                          <td className="py-2 pr-3 font-mono">
                            <button
                              type="button"
                              className="text-primary hover:underline"
                              onClick={() => {
                                setSelectedId(log.spanId);
                                setTab("waterfall");
                              }}
                            >
                              {log.spanId}
                            </button>
                          </td>
                          <td className="py-2 font-mono">{log.body}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </SegmentPanel>

        <SegmentPanel value="resource">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Resource and context</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="grid gap-3 sm:grid-cols-2">
                {Object.entries(trace.resource.attributes).map(([key, value]) => (
                  <div key={key}>
                    <dt className="font-mono text-[11px] text-muted-foreground">{key}</dt>
                    <dd className="font-mono text-sm">{String(value)}</dd>
                  </div>
                ))}
                <div>
                  <dt className="font-mono text-[11px] text-muted-foreground">traceparent</dt>
                  <dd className="break-all font-mono text-sm">{trace.traceparent}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] text-muted-foreground">factory.run.id</dt>
                  <dd className="font-mono text-sm">{trace.runId}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] text-muted-foreground">factory.request.id</dt>
                  <dd className="font-mono text-sm">{trace.requestId}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </SegmentPanel>
      </SegmentTabs>
    </div>
  );
}
