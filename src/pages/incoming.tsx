import { useNavigate } from "react-router";
import { Inbox } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { Button } from "@/components/atoms/ui/button";
import { Badge } from "@/components/atoms/ui/badge";
import { useFactory } from "@/providers/factory-provider";
import { useRuns } from "@/providers/runs-provider";
import { formatDateTime } from "@/lib/format";

export function IncomingPage() {
  const { intake, acceptIntake, dismissIntake, can } = useFactory();
  const { addRun } = useRuns();
  const navigate = useNavigate();

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Work"
          title="Incoming"
          description="Tickets, email, and GitHub issues waiting to become factory requests."
          icon={<Inbox className="size-5" aria-hidden="true" />}
        />
      }
    >
        {intake.length === 0 ? (
          <p className="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
            No incoming items. New tickets will land here.
          </p>
        ) : (
          <ul className="space-y-3">
            {intake.map((item) => (
              <li key={item.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="capitalize">
                    {item.channel}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{item.from}</span>
                </div>
                <h2 className="mt-2 font-medium">{item.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{item.summary}</p>
                <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(item.receivedAt)}</p>
                {item.suggestedDuplicateRunId ? (
                  <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">
                    Possible duplicate of an open request.
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={!can("create_request")}
                    onClick={() => {
                      const accepted = acceptIntake(item.id);
                      if (!accepted) return;
                      const run = addRun({
                        requesterRole: "support",
                        title: accepted.title,
                        spec: accepted.summary,
                        specFields: {
                          whatUserSees: accepted.summary,
                          whatTheyExpect: accepted.title,
                          scenario: accepted.summary,
                          screenArea: "FormFlow",
                          urgency: "medium",
                        },
                      });
                      toast.success("Request created from intake");
                      navigate(`/runs/${run.id}`);
                    }}
                  >
                    Make a request
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => dismissIntake(item.id)}>
                    Dismiss
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
    </PageTemplate>
  );
}
