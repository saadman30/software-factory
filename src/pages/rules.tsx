import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  BookOpen,
  Boxes,
  Code,
  FlaskConical,
  Globe,
  History,
  Save,
  Search,
  Shield,
} from "lucide-react";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { MonacoEditor } from "@/components/atoms/monaco-editor";
import { Badge } from "@/components/atoms/ui/badge";
import { Button } from "@/components/atoms/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/ui/card";
import { Input } from "@/components/atoms/ui/input";
import { ScrollArea } from "@/components/atoms/ui/scroll-area";
import { Separator } from "@/components/atoms/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/atoms/ui/select";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { getIncidents, getRules, getRulesPackSummary } from "@/lib/data";
import { formatDate, formatDateTime } from "@/lib/format";
import type { Rule, RuleCategory, RuleStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTabParam } from "@/hooks/use-tab-param";
import { useFactory } from "@/providers/factory-provider";
import { useSearchParams } from "react-router";
import { PluginScope } from "@/components/molecules/plugin-scope";

const ruleTabs = ["rules", "incidents"] as const;
type RuleTab = (typeof ruleTabs)[number];

const categories: RuleCategory[] = [
  "security",
  "coding-standard",
  "architecture",
  "testing",
  "wordpress-org",
];

const categoryIcon = {
  security: Shield,
  "coding-standard": Code,
  architecture: Boxes,
  testing: FlaskConical,
  "wordpress-org": Globe,
} as const;

function CatchBar({ caught, total }: { caught: number; total: number }) {
  const rate = total === 0 ? 0 : caught / total;
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-emerald-500"
          style={{ width: `${Math.round(rate * 100)}%` }}
        />
      </div>
      <span className="text-[10px] text-muted-foreground">
        {caught}/{total || "—"}
      </span>
    </div>
  );
}

function ProgressRing({ rate }: { rate: number }) {
  const r = 28;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - rate);
  return (
    <svg width="72" height="72" viewBox="0 0 72 72" className="shrink-0">
      <circle
        cx="36"
        cy="36"
        r={r}
        fill="none"
        stroke="currentColor"
        className="text-muted"
        strokeWidth="6"
      />
      <circle
        cx="36"
        cy="36"
        r={r}
        fill="none"
        stroke="currentColor"
        className="text-emerald-500"
        strokeWidth="6"
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 36 36)"
      />
      <text
        x="36"
        y="40"
        textAnchor="middle"
        className="fill-foreground text-[12px] font-semibold"
      >
        {Math.round(rate * 100)}%
      </text>
    </svg>
  );
}

export function RulesPage() {
  return (
    <PluginScope title="Safety rules">
      <RulesBody />
    </PluginScope>
  );
}

function RulesBody() {
  const initialRules = getRules();
  const incidents = getIncidents();
  const summary = getRulesPackSummary();
  const { ruleDrafts, draftRuleFromIncident, can } = useFactory();

  const canEdit = can("edit_rules");
  const [rules, setRules] = useState<Rule[]>(initialRules);
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(initialRules));
  const dirty = JSON.stringify(rules) !== savedSnapshot;
  const [selectedId, setSelectedId] = useState(rules[0]?.id ?? "");
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const [tab, setTab] = useTabParam(ruleTabs, "rules");

  const selected = rules.find((r) => r.id === selectedId) ?? rules[0];

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = rules.filter((r) => {
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.category.includes(q) ||
        r.source.includes(q)
      );
    });
    return categories
      .map((category) => ({
        category,
        rules: filtered.filter((r) => r.category === category),
      }))
      .filter((g) => g.rules.length > 0);
  }, [rules, query]);

  function updateSelected(patch: Partial<Rule>) {
    if (!selected || !canEdit) return;
    setRules((prev) =>
      prev.map((r) => (r.id === selected.id ? { ...r, ...patch } : r))
    );
  }

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Factory setup"
          title="Safety rules"
          icon={<BookOpen className="size-5" aria-hidden="true" />}
          description={
            canEdit
              ? "These rules are automatic checks. A generated change cannot be marked ready if it breaks an active rule. Save a candidate pack, then replay golden requests on Evals."
              : "These rules are automatic checks. Editing needs an engineering lead. You can still read every rule."
          }
        />
      }
    >
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card px-4 py-3">
          <ProgressRing rate={summary.rate} />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium">
              Safety rules v{summary.version} catch {summary.caught} of{" "}
              {summary.total} past incidents (
              {Math.round(summary.rate * 100)}%)
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary.uncaught.length === 0
                ? "No past incidents are still missed."
                : `${summary.uncaught.length} past incident${summary.uncaught.length === 1 ? "" : "s"} still missed. Open Incidents for the list.`}
            </p>
          </div>
        </div>

        <SegmentTabs
          value={tab}
          onValueChange={(next) => setTab(next as RuleTab)}
          items={[
            { value: "rules", label: "Rules", count: rules.length },
            { value: "incidents", label: "Incidents", count: incidents.length },
          ]}
        >
          <SegmentPanel value="rules">
        <div className="grid min-h-[560px] gap-4 lg:grid-cols-[280px_1fr]">
          <Card className="overflow-hidden">
            <CardHeader className="space-y-2 pb-2">
              <CardTitle>All rules</CardTitle>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  value={query}
                  onChange={(e) => {
                    const params = new URLSearchParams(searchParams.toString());
                    if (e.target.value) params.set("q", e.target.value);
                    else params.delete("q");
                    setSearchParams(params, { replace: true });
                  }}
                  placeholder="Search rules…"
                  className="h-8 pl-8"
                  aria-label="Filter rules"
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[480px]">
                {grouped.length === 0 ? (
                  <p className="p-4 text-sm text-muted-foreground">
                    No rules match this filter.
                  </p>
                ) : (
                  grouped.map((group) => {
                    const CategoryIcon = categoryIcon[group.category];
                    return (
                    <div key={group.category} className="px-2 pb-3">
                      <div className="sticky top-0 z-10 flex items-center gap-1.5 bg-card px-2 py-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        <CategoryIcon className="size-3" aria-hidden="true" />
                        {group.category}
                      </div>
                      <div className="space-y-0.5">
                        {group.rules.map((rule) => (
                          <button
                            key={rule.id}
                            type="button"
                            onClick={() => setSelectedId(rule.id)}
                            className={cn(
                              "w-full rounded-md px-2 py-2 text-left transition-colors",
                              selected?.id === rule.id
                                ? "bg-muted"
                                : "hover:bg-muted/50"
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-medium leading-snug">
                                {rule.name}
                              </span>
                              <Badge
                                variant="outline"
                                className="shrink-0 capitalize text-[10px]"
                              >
                                {rule.status}
                              </Badge>
                            </div>
                            <div className="mt-1.5">
                              <CatchBar
                                caught={rule.incidentsCaught}
                                total={rule.incidentsTotal}
                              />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                    );
                  })
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {selected ? (
            <Card className="overflow-hidden">
              <CardHeader className="space-y-3 pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{selected.name}</CardTitle>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                      <span className="capitalize">{selected.category}</span>
                      <span>·</span>
                      <span>{selected.source}</span>
                      <span>·</span>
                      <span className="font-mono">v{selected.version}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={selected.status}
                      onValueChange={(v) => {
                        if (!v || !canEdit) return;
                        updateSelected({ status: v as RuleStatus });
                      }}
                    >
                      <SelectTrigger className="w-32" size="sm" disabled={!canEdit} aria-label="Rule status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="draft">Draft</SelectItem>
                        <SelectItem value="disabled">Disabled</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      size="sm"
                      disabled={!canEdit || !dirty}
                      onClick={() => {
                        setSavedSnapshot(JSON.stringify(rules));
                        toast.success("Candidate rule pack saved", {
                          description: "Replay golden requests on Evals before promoting this pack.",
                        });
                      }}
                    >
                      <Save className="size-3.5" aria-hidden="true" />
                      Save candidate pack
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span>
                    Caught{" "}
                    <strong className="text-foreground">
                      {selected.incidentsCaught}/{selected.incidentsTotal}
                    </strong>
                  </span>
                  <span>
                    Last triggered{" "}
                    <strong className="text-foreground">
                      {selected.lastTriggered
                        ? formatDateTime(selected.lastTriggered)
                        : "Never"}
                    </strong>
                  </span>
                </div>
              </CardHeader>
              <Separator />
              <CardContent className="grid gap-4 p-0 lg:grid-cols-[1fr_220px]">
                <div className="h-[420px] min-w-0 border-r border-border">
                  <MonacoEditor
                    value={selected.body}
                    language={
                      selected.language === "regex"
                        ? "plaintext"
                        : selected.language
                    }
                    onChange={(body) => updateSelected({ body })}
                    readOnly={!canEdit}
                  />
                </div>
                <div className="space-y-3 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <History className="size-3" aria-hidden="true" />
                    Version history
                  </div>
                  <ul className="space-y-2">
                    {selected.versionHistory.map((v) => (
                      <li
                        key={v.version}
                        className="rounded-md border border-border p-2 text-xs"
                      >
                        <div className="font-mono font-medium">v{v.version}</div>
                        <div className="text-muted-foreground">
                          {formatDate(v.updatedAt)}
                        </div>
                        <div className="mt-1">{v.note}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
          </SegmentPanel>

          <SegmentPanel value="incidents" className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Incidents these rules would still miss</CardTitle>
              </CardHeader>
              <CardContent>
                {summary.uncaught.length === 0 ? (
                  <p className="text-sm text-muted-foreground">None</p>
                ) : (
                  <ul className="space-y-3">
                    {summary.uncaught.map((inc) => (
                      <li key={inc.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {inc.id}
                          </span>{" "}
                          {inc.title}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!can("edit_rules") || ruleDrafts.some((draft) => draft.incidentId === inc.id)}
                          onClick={() => {
                            draftRuleFromIncident(inc.id, `Guard: ${inc.title}`);
                            toast.success("Draft rule created", {
                              description: "Review it in the rules list before making it active.",
                            });
                          }}
                        >
                          {ruleDrafts.some((draft) => draft.incidentId === inc.id)
                            ? "Draft created"
                            : "Draft a rule"}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                {ruleDrafts.length > 0 ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    {ruleDrafts.length} draft rule{ruleDrafts.length === 1 ? "" : "s"} waiting for review.
                  </p>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  Did the current rule pack catch each past incident?
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {incidents.map((inc) => {
                    const caught = inc.caughtByRuleIds.length > 0;
                    return (
                      <li
                        key={inc.id}
                        className="flex items-start justify-between gap-3 px-3 py-2 text-sm"
                      >
                        <div>
                          <div className="font-medium">{inc.title}</div>
                          <div className="text-xs text-muted-foreground">
                            {inc.source} · {inc.date}
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className={
                            caught
                              ? "border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                              : "border-red-500/30 text-red-600 dark:text-red-400"
                          }
                        >
                          {caught ? "Caught" : "Missed"}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          </SegmentPanel>
        </SegmentTabs>
    </PageTemplate>
  );
}
