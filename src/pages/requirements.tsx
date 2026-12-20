import { Link } from "@/components/atoms/link";
import { Plus, ScrollText } from "lucide-react";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { Button } from "@/components/atoms/ui/button";
import { PluginScope } from "@/components/molecules/plugin-scope";
import { StatusBadge } from "@/components/molecules/status-badge";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptyInboxArt } from "@/components/atoms/illustrations";
import { RelativeTime } from "@/components/atoms/relative-time";
import { useRuns } from "@/providers/runs-provider";
import { useFactory } from "@/providers/factory-provider";
import { isApprovedRequirement, isListedRequirement } from "@/lib/workflow";
import { paths } from "@/lib/paths";
import { specStatusCopy } from "@/lib/copy";
import { toast } from "sonner";

export function RequirementsPage() {
  return (
    <PluginScope title="Requirements">
      <RequirementsBody />
    </PluginScope>
  );
}

function RequirementsBody() {
  const { specs, getKnowledgeArticle, requestFactoryRun } = useRuns();
  const { can, recordAudit } = useFactory();
  const requirements = specs
    .filter(isListedRequirement)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Work"
          title="Requirements"
          description="Write and clarify a change, submit it for approval, then request a factory run."
          icon={<ScrollText className="size-5" aria-hidden="true" />}
          actions={
            <Button size="lg" className="hidden h-10 lg:inline-flex" nativeButton={false} render={<Link href={paths.newRequirement} />}>
              <Plus className="size-4" aria-hidden="true" />
              Write requirements
            </Button>
          }
        />
      }
    >
      {requirements.length === 0 ? (
        <EmptyState
          illustration={<EmptyInboxArt />}
          title="No requirements yet"
          description="Start by writing requirements against a FormFlow spec."
          action={
            <Button nativeButton={false} render={<Link href={paths.newRequirement} />}>
              Write requirements
            </Button>
          }
        />
      ) : (
        <ul className="overflow-hidden rounded-xl border border-border bg-card">
          {requirements.map((spec, index) => {
            const article = spec.basedOnArticleId ? getKnowledgeArticle(spec.basedOnArticleId) : undefined;
            const approved = isApprovedRequirement(spec);
            return (
              <li key={spec.id} className={index > 0 ? "border-t border-border" : ""}>
                <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
                  <Link href={paths.requirement(spec.id)} className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{spec.title}</span>
                      <StatusBadge status={spec.status} />
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{specStatusCopy[spec.status].help}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {article ? `Changes ${article.title}` : "Needs a spec link"}
                      {approved ? ` · Approved version ${spec.approvedVersion ?? spec.version ?? "1"}` : ""}
                      {" · "}
                      {spec.authorName ?? "Unknown"} · <RelativeTime iso={spec.updatedAt} />
                    </p>
                  </Link>
                  {approved && can("request_factory_run") ? (
                    <Button
                      size="sm"
                      onClick={() => {
                        const run = requestFactoryRun(spec.id);
                        if (!run) return;
                        recordAudit("Requested factory run", spec.id, run.id);
                        toast.success("Factory run requested", {
                          description: "Open Queue, then open the run.",
                        });
                      }}
                    >
                      Request factory run
                    </Button>
                  ) : approved ? (
                    <p className="text-xs text-muted-foreground">Engineering lead requests the factory run.</p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </PageTemplate>
  );
}
