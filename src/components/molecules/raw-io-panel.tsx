import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/atoms/ui/accordion";
import type { Stage } from "@/lib/types";

export function RawIoPanel({ stage }: { stage: Stage }) {
  return (
    <Accordion className="rounded-lg border border-border">
      <AccordionItem value="raw">
        <AccordionTrigger className="px-3 text-sm">
          Technical logs for this step
        </AccordionTrigger>
        <AccordionContent className="px-3">
          <div className="grid gap-3 lg:grid-cols-3">
            <LogBlock title="Input" body={stage.input || "—"} />
            <LogBlock title="Output" body={stage.output || "—"} />
            <LogBlock
              title="Logs"
              body={stage.logs.length ? stage.logs.join("\n") : "—"}
            />
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function LogBlock({ title, body }: { title: string; body: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </div>
      <pre className="max-h-48 overflow-auto rounded-md bg-muted/60 p-2 font-mono text-[11px] leading-relaxed text-foreground/90 whitespace-pre-wrap">
        {body}
      </pre>
    </div>
  );
}
