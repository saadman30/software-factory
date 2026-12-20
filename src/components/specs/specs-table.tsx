import { useMemo, useState } from "react";
import { Link } from "@/components/link";
import {
  ArrowRight,
  ClipboardList,
  CheckCircle2,
  FileWarning,
  FlaskConical,
  Link2,
  Plus,
  Search,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PageBody, PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { EmptySearchArt } from "@/components/illustrations";
import { StatusBadge } from "@/components/status-badge";
import { IconTile } from "@/components/icon-tile";
import { getSpecs } from "@/lib/data";
import { coverageSummary, lintSpec } from "@/lib/spec";
import { specStatusLabel } from "@/lib/status";
import type { SpecStatus } from "@/lib/types";
import { specStatusIcon } from "@/lib/visuals";
import { cn } from "@/lib/utils";

const statuses: Array<SpecStatus | "all"> = [
  "all",
  "draft",
  "ready",
  "in_progress",
  "verified",
];

export function SpecsTable() {
  const specs = getSpecs();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<SpecStatus | "all">("all");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return specs
      .filter((s) => {
        if (status !== "all" && s.status !== status) return false;
        if (!q) return true;
        return s.title.toLowerCase().includes(q) || s.id.toLowerCase().includes(q);
      })
      .map((s) => {
        const findings = lintSpec(s);
        const coverage = coverageSummary(s);
        return {
          spec: s,
          coverage,
          lintIssues: findings.filter((f) => f.severity === "blocking").length,
        };
      });
  }, [specs, query, status]);

  return (
    <>
      <PageHeader
        eyebrow="Work"
        title="Specs"
        icon={<ClipboardList className="size-5" aria-hidden="true" />}
        description="Use a spec when a change needs a written goal, scope, acceptance criteria, and tests."
        actions={
          <Button size="lg" className="h-10" nativeButton={false} render={<Link href="/specs/new" />}>
            <Plus className="size-4" aria-hidden="true" />
            New spec
          </Button>
        }
      />
      <PageBody>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search specs…"
              className="h-10 pl-9"
              aria-label="Search specs"
              autoComplete="off"
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {rows.length} of {specs.length} specs
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter specs">
          {statuses.map((key) => {
            const selected = status === key;
            const Icon = key === "all" ? ClipboardList : specStatusIcon[key];
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setStatus(key)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors",
                  selected
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card hover:bg-muted"
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {key === "all" ? "All specs" : specStatusLabel[key]}
              </button>
            );
          })}
        </div>

        {rows.length === 0 ? (
          <EmptyState
            illustration={<EmptySearchArt />}
            title="No specs match this view"
            description="Try another search, or start a new spec if you need a structured plan before the factory begins."
            action={
              <Button nativeButton={false} render={<Link href="/specs/new" />}>
                New spec
              </Button>
            }
          />
        ) : (
          <ul className="space-y-2.5">
            {rows.map(({ spec, coverage, lintIssues }) => {
              const SpecIcon = specStatusIcon[spec.status];
              return (
              <li key={spec.id}>
                <Link
                  href={`/specs/${spec.id}`}
                  className="surface-card hover-surface block p-4"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 gap-3">
                      <IconTile className="mt-0.5">
                        <SpecIcon className="size-4" aria-hidden="true" />
                      </IconTile>
                      <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold">{spec.title}</h2>
                        <StatusBadge status={spec.status} />
                      </div>
                      <p className="line-clamp-1 text-sm text-muted-foreground">
                        {spec.intent}
                      </p>
                      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <FlaskConical className="size-3" aria-hidden="true" />
                          {coverage.covered} of {coverage.total} criteria have tests
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {lintIssues === 0 ? (
                            <CheckCircle2 className="size-3" aria-hidden="true" />
                          ) : (
                            <FileWarning className="size-3" aria-hidden="true" />
                          )}
                          {lintIssues === 0
                            ? "No blocking issues"
                            : `${lintIssues} blocking issue${lintIssues === 1 ? "" : "s"}`}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Link2 className="size-3" aria-hidden="true" />
                          {spec.runIds.length === 0
                            ? "No linked requests"
                            : `${spec.runIds.length} linked request${spec.runIds.length === 1 ? "" : "s"}`}
                        </span>
                      </div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                      Open spec
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </li>
              );
            })}
          </ul>
        )}
      </PageBody>
    </>
  );
}
