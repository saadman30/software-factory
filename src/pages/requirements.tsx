import { Link } from "@/components/atoms/link";
import { Plus, ScrollText } from "lucide-react";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { Button } from "@/components/atoms/ui/button";
import { PluginScope } from "@/components/molecules/plugin-scope";
import { StatusBadge } from "@/components/molecules/status-badge";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptyInboxArt } from "@/components/atoms/illustrations";
import { RelativeTime } from "@/components/atoms/relative-time";
import { FilterChips } from "@/components/molecules/filter-chips";
import { useRuns } from "@/providers/runs-provider";
import { useFactory } from "@/providers/factory-provider";
import { canRequestFactoryRun, isListedRequirement, latestFactoryRun } from "@/lib/workflow";
import { paths } from "@/lib/paths";
import { specStatusCopy } from "@/lib/copy";
import { toast } from "sonner";
import { useMemo, useState } from "react";
import type { SpecStatus } from "@/lib/types";

const FILTERS: Array<SpecStatus | "all"> = [
  "all",
  "draft",
  "awaiting_approval",
  "approved",
  "in_factory",
  "merged",
  "closed",
];

export function RequirementsPage() {
  return (
    <PluginScope title="Requirements">
      <RequirementsBody />
    </PluginScope>
  );
}

function RequirementsBody() {
  const { specs, runs, getKnowledgeArticle, requestFactoryRun } = useRuns();
  const { can, recordAudit } = useFactory();
  const [filter, setFilter] = useState<SpecStatus | "all">("all");
  const requirements = useMemo(
    () =>
      specs
        .filter(isListedRequirement)
        .filter((spec) => filter === "all" || spec.status === filter)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [filter, specs]
  );

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Work"
          title="Requirements"
          description="One requirement is one proposed change against a FormFlow spec. Write it, approve it, then request a factory run."
          icon={<ScrollText className="size-5" aria-hidden="true" />}
          actions={
            <Button size="lg" className="hidden h-10 lg:inline-flex" nativeButton={false} render={<Link href={paths.newRequirement} />}>
              <Plus className="size-4" aria-hidden="true" />
              Write requirement
            </Button>
          }
        />
      }
    >
      <FilterChips
        value={filter}
        onChange={(next) => setFilter(next as SpecStatus | "all")}
        label="Requirement status"
        items={FILTERS.map((value) => ({
          value,
          label: value === "all" ? "All" : specStatusCopy[value].label,
        }))}
      />
      {requirements.length === 0 ? (
        <EmptyState
          illustration={<EmptyInboxArt />}
          title="No requirements in this view"
          description="Start by writing a requirement against a FormFlow spec."
          action={
            <Button nativeButton={false} render={<Link href={paths.newRequirement} />}>
              Write requirement
            </Button>
          }
        />
      ) : (
        <ul className="overflow-hidden rounded-xl border border-border bg-card">
          {requirements.map((spec, index) => {
            const article = spec.basedOnArticleId ? getKnowledgeArticle(spec.basedOnArticleId) : undefined;
            const latest = latestFactoryRun(spec, runs);
            const canRequest = canRequestFactoryRun(spec, runs);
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
                      {spec.approvedVersion ? ` · Approved revision ${spec.approvedVersion}` : ""}
                      {spec.status === "merged" && article ? ` · Spec ${article.currentVersion}` : ""}
                      {" · "}
                      {spec.authorName ?? "Unknown"} · <RelativeTime iso={spec.updatedAt} />
                    </p>
                  </Link>
                  <div className="flex flex-wrap gap-2">
                    {latest && spec.status === "in_factory" ? (
                      <Button size="sm" variant="outline" nativeButton={false} render={<Link href={paths.queueRun(latest.id)} />}>
                        Open factory run
                      </Button>
                    ) : null}
                    {spec.status === "merged" && latest ? (
                      <Button size="sm" variant="outline" nativeButton={false} render={<Link href={paths.queueRun(latest.id)} />}>
                        Open merged run
                      </Button>
                    ) : null}
                    {canRequest && can("request_factory_run") ? (
                      <Button
                        size="sm"
                        onClick={() => {
                          const run = requestFactoryRun(spec.id);
                          if (!run) return;
                          recordAudit("Requested factory run", spec.id, run.id);
                          toast.success("Factory run requested", {
                            description: "Open the run for the plan, checks, and review.",
                          });
                        }}
                      >
                        Request factory run
                      </Button>
                    ) : canRequest ? (
                      <p className="text-xs text-muted-foreground">Engineering lead requests the factory run.</p>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </PageTemplate>
  );
}
