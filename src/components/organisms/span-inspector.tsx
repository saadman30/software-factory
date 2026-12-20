import { Link } from "@/components/atoms/link";
import { formatDateTime } from "@/lib/format";
import { formatDurationMs } from "@/lib/trace";
import type { Span, Trace } from "@/lib/types";
import { SpanStatusBadge } from "@/components/molecules/span-status-badge";

export function SpanInspector({ trace, span }: { trace: Trace; span: Span }) {
  const attributes = Object.entries(span.attributes);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-mono text-sm font-semibold">{span.name}</h2>
          <SpanStatusBadge status={span.status.code} />
        </div>
        {span.status.message ? (
          <p className="text-sm text-muted-foreground">{span.status.message}</p>
        ) : null}
      </div>

      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <Meta label="Span ID" value={span.spanId} />
        <Meta label="Parent span" value={span.parentSpanId ?? "root"} />
        <Meta label="Kind" value={span.kind} />
        <Meta label="Duration" value={formatDurationMs(span.durationMs)} />
        <Meta label="Started" value={formatDateTime(span.startTime)} />
        <Meta label="Ended" value={span.endTime ? formatDateTime(span.endTime) : "Open"} />
      </dl>

      <section className="space-y-2">
        <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Attributes
        </h3>
        {attributes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No attributes on this span.</p>
        ) : (
          <dl className="overflow-hidden rounded-lg border border-border">
            {attributes.map(([key, value]) => (
              <div
                key={key}
                className="grid gap-1 border-b border-border px-3 py-2 last:border-b-0 sm:grid-cols-[minmax(10rem,16rem)_1fr]"
              >
                <dt className="font-mono text-[11px] text-muted-foreground">{key}</dt>
                <dd className="break-all font-mono text-[12px]">{String(value)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Events
        </h3>
        {span.events.length === 0 ? (
          <p className="text-sm text-muted-foreground">No events recorded.</p>
        ) : (
          <ul className="space-y-2">
            {span.events.map((event, index) => (
              <li key={`${event.name}-${index}`} className="rounded-lg border border-border px-3 py-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-mono text-[12px] font-medium">{event.name}</span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {formatDateTime(event.timestamp)}
                  </span>
                </div>
                <dl className="mt-1 space-y-0.5">
                  {Object.entries(event.attributes).map(([key, value]) => (
                    <div key={key} className="text-[12px]">
                      <span className="font-mono text-muted-foreground">{key}</span>{" "}
                      <span className="font-mono">{String(value)}</span>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>

      {span.links.length > 0 ? (
        <section className="space-y-2">
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Links
          </h3>
          <ul className="space-y-2">
            {span.links.map((link) => (
              <li key={`${link.traceId}-${link.spanId}`} className="rounded-lg border border-border px-3 py-2 text-sm">
                <Link href={`/traces/${link.traceId}`} className="font-mono text-primary hover:underline">
                  {link.traceId}
                </Link>
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                  {String(link.attributes["factory.link.kind"] ?? "related")} · span {link.spanId}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="font-mono text-[11px] text-muted-foreground">
        trace {trace.traceId}
      </p>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-all font-mono text-[12px]">{value}</dd>
    </div>
  );
}
