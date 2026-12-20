import { useState } from "react";
import { useNavigate } from "react-router";
import { Inbox } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { Button } from "@/components/atoms/ui/button";
import { Link } from "@/components/atoms/link";
import { Badge } from "@/components/atoms/ui/badge";
import { Textarea } from "@/components/atoms/ui/textarea";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";
import { PluginScope } from "@/components/molecules/plugin-scope";
import { useFactory } from "@/providers/factory-provider";
import { useRuns } from "@/providers/runs-provider";
import { formatDateTime } from "@/lib/format";
import { paths } from "@/lib/paths";
import type { IntakeItem } from "@/lib/ops-types";

export function IncomingPage() {
  return (
    <PluginScope title="Incoming">
      <IncomingBody />
    </PluginScope>
  );
}

function IncomingBody() {
  const { intake, acceptIntake, dismissIntake, restoreIntake, linkIntake, can, currentUser } =
    useFactory();
  const { addRequirement, getRunById } = useRuns();
  const navigate = useNavigate();
  const [dismissId, setDismissId] = useState<string | null>(null);
  const [editing, setEditing] = useState<IntakeItem | null>(null);
  const [draft, setDraft] = useState("");
  const [sourceId, setSourceId] = useState<string | null>(null);

  function convert(item: IntakeItem, spec: string) {
    const accepted = acceptIntake(item.id);
    if (!accepted) return;
    const requirement = addRequirement(
      {
        id: "spec-draft",
        title: accepted.title,
        plugin: "FormFlow",
        status: "draft",
        intent: spec,
        scope: [accepted.summary || "FormFlow"],
        nonGoals: [],
        contextFiles: [],
        acceptanceCriteria: [],
        testCases: [],
        openQuestions: [],
        runIds: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      { name: currentUser.name, role: currentUser.role }
    );
    toast.success("Requirement created from intake");
    navigate(paths.requirement(requirement.id));
  }

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Work"
          title="Incoming"
          description="Untriaged tickets, email, and GitHub issues. Open the source, link a duplicate, then convert."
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
          {intake.map((item) => {
            const duplicate = item.suggestedDuplicateRunId
              ? getRunById(item.suggestedDuplicateRunId)
              : undefined;
            return (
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
                {sourceId === item.id ? (
                  <div className="mt-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
                    <p className="font-medium">Original {item.channel}</p>
                    <p className="mt-1 text-muted-foreground">From {item.from}</p>
                    <p className="mt-2 whitespace-pre-wrap">{item.title}</p>
                    <p className="mt-1 text-muted-foreground">{item.summary}</p>
                  </div>
                ) : null}
                {duplicate ? (
                  <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">
                    <p>Possible duplicate of {duplicate.title}.</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" nativeButton={false} render={<Link href={paths.queueRun(duplicate.id)} />}>
                        Open existing
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          linkIntake(item.id, duplicate.id);
                          toast.success("Linked to the existing request");
                        }}
                      >
                        Link
                      </Button>
                    </div>
                  </div>
                ) : null}
                {editing?.id === item.id ? (
                  <div className="mt-3 space-y-2">
                    <Textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={4} />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => convert(item, draft.trim() || item.summary)}>
                        Send request
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setEditing(null)}>
                        Cancel edit
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSourceId((current) => (current === item.id ? null : item.id))}
                    >
                      {sourceId === item.id ? "Hide source" : "Open source"}
                    </Button>
                    <Button
                      size="sm"
                      disabled={!can("create_request")}
                      onClick={() => {
                        setEditing(item);
                        setDraft(`${item.summary}\n\nOriginal ticket: ${item.title}`);
                      }}
                    >
                      {duplicate ? "Create anyway" : "Review and convert"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setDismissId(item.id)}>
                      Dismiss
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={dismissId !== null}
        title="Dismiss this incoming item?"
        description="It leaves the triage list. You can undo this from the toast."
        confirmLabel="Dismiss"
        tone="destructive"
        onOpenChange={(open) => !open && setDismissId(null)}
        onConfirm={() => {
          if (!dismissId) return;
          const id = dismissId;
          dismissIntake(id);
          toast.message("Incoming item dismissed", {
            action: {
              label: "Undo",
              onClick: () => restoreIntake(id),
            },
          });
        }}
      />
    </PageTemplate>
  );
}
