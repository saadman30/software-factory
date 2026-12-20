import { useParams } from "react-router";
import { Link } from "@/components/atoms/link";
import { ArrowLeft } from "lucide-react";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptyMissingArt } from "@/components/atoms/illustrations";
import { PageTemplate } from "@/components/templates/page-layout";
import { Button } from "@/components/atoms/ui/button";
import { TraceView } from "@/components/organisms/trace-view";
import { useRuns } from "@/providers/runs-provider";

export function TraceDetailPage() {
  const { id } = useParams();
  const { getTrace } = useRuns();
  const trace = id ? getTrace(id) : undefined;

  if (!trace) {
    return (
      <PageTemplate>
        <EmptyState
          illustration={<EmptyMissingArt />}
          title="Trace not found"
          description="This trace is not in the current session. Search by trace ID, run ID, or W3C traceparent."
          action={
            <Button variant="outline" nativeButton={false} render={<Link href="/traces" />}>
              Back to traces
            </Button>
          }
        />
      </PageTemplate>
    );
  }

  return (
    <PageTemplate bodyClassName="space-y-4">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 gap-1.5 text-muted-foreground"
        nativeButton={false}
        render={<Link href="/traces" />}
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        All traces
      </Button>
      <TraceView key={trace.traceId} trace={trace} />
    </PageTemplate>
  );
}
