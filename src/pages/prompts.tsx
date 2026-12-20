import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Code,
  Map,
  MessageCircleQuestion,
  MessageSquareCode,
  Save,
  Wrench,
} from "lucide-react";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { MonacoDiff } from "@/components/atoms/monaco-diff";
import { MonacoEditor } from "@/components/atoms/monaco-editor";
import { Badge } from "@/components/atoms/ui/badge";
import { Button } from "@/components/atoms/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/ui/card";
import { Input } from "@/components/atoms/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/atoms/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/atoms/ui/tabs";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { getPromptConfigs } from "@/lib/data";
import { useRuns } from "@/providers/runs-provider";
import type { PromptConfig, PromptStage } from "@/lib/types";
import { formatDuration, formatUsd } from "@/lib/status";
import { formatDate } from "@/lib/format";
import { StatusBadge } from "@/components/molecules/status-badge";
import { useTabParam } from "@/hooks/use-tab-param";
import { Link } from "@/components/atoms/link";

const stages: PromptStage[] = [
  "clarifier",
  "planner",
  "generator",
  "repair",
];

const stageLabel: Record<PromptStage, string> = {
  clarifier: "Clarify",
  planner: "Plan",
  generator: "Write code",
  repair: "Repair",
};

const stageIcon = {
  clarifier: MessageCircleQuestion,
  planner: Map,
  generator: Code,
  repair: Wrench,
} as const;

const stageHelp: Record<PromptStage, string> = {
  clarifier: "Asks follow-up questions and writes acceptance criteria.",
  planner: "Decides which files and tests the change needs.",
  generator: "Writes the code change.",
  repair: "Tries to fix a change that failed checks.",
};

const promptTabs = ["write", "versions", "compare"] as const;
type PromptTab = (typeof promptTabs)[number];

export function PromptsPage() {
  const initial = getPromptConfigs();
  const [configs, setConfigs] = useState<PromptConfig[]>(initial);
  const [stage, setStage] = useState<PromptStage>("clarifier");
  const current = configs.find((c) => c.stage === stage)!;
  const [tab, setTab] = useTabParam(promptTabs, "write");

  const [leftVersion, setLeftVersion] = useState(current.history[1]?.version ?? current.version);
  const [rightVersion, setRightVersion] = useState(current.history[0]?.version ?? current.version);

  const { runs } = useRuns();
  const [compareA, setCompareA] = useState("run-001");
  const [compareB, setCompareB] = useState("run-002");

  const leftBody =
    current.history.find((h) => h.version === leftVersion)?.body ?? current.body;
  const rightBody =
    current.history.find((h) => h.version === rightVersion)?.body ?? current.body;

  const runA = runs.find((r) => r.id === compareA);
  const runB = runs.find((r) => r.id === compareB);

  const comparableRuns = useMemo(
    () =>
      runs.filter((r) =>
        ["passed", "failed", "needs_human", "merged"].includes(r.status)
      ),
    [runs]
  );

  function patchCurrent(patch: Partial<PromptConfig>) {
    setConfigs((prev) =>
      prev.map((c) => (c.stage === stage ? { ...c, ...patch } : c))
    );
  }

  function changeStage(next: PromptStage) {
    setStage(next);
    const cfg = configs.find((c) => c.stage === next)!;
    setLeftVersion(cfg.history[1]?.version ?? cfg.version);
    setRightVersion(cfg.history[0]?.version ?? cfg.version);
  }

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Factory setup"
          title="Instructions"
          icon={<MessageSquareCode className="size-5" aria-hidden="true" />}
          description="Written instructions the factory follows at each step. Edit only if you know how the factory should behave differently."
          actions={
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" nativeButton={false} render={<Link href="/evals" />}>
                Open evals
              </Button>
              <Button
                onClick={() =>
                  toast.success("Instructions saved in this preview", {
                    description: "Replay golden requests on Evals before promoting a new pack.",
                  })
                }
              >
                <Save className="size-3.5" aria-hidden="true" />
                Save instructions
              </Button>
            </div>
          }
        />
      }
    >
        <SegmentTabs
          value={tab}
          onValueChange={(next) => setTab(next as PromptTab)}
          items={[
            { value: "write", label: "Write" },
            { value: "versions", label: "Versions" },
            { value: "compare", label: "Compare requests" },
          ]}
        >
          <SegmentPanel value="write" className="space-y-4">
            <StagePicker stage={stage} onChange={changeStage} />
            <p className="text-sm text-muted-foreground">{stageHelp[stage]}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Model</span>
                <Input
                  value={current.model}
                  onChange={(e) => patchCurrent({ model: e.target.value })}
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Max repair attempts</span>
                <Input
                  type="number"
                  min={0}
                  max={5}
                  value={current.maxRepairAttempts}
                  onChange={(e) =>
                    patchCurrent({
                      maxRepairAttempts: Number(e.target.value) || 0,
                    })
                  }
                  disabled={stage !== "repair"}
                />
              </label>
              <div className="space-y-1.5 text-sm">
                <span className="font-medium">Current version</span>
                <div className="flex h-8 items-center">
                  <Badge variant="outline" className="font-mono">
                    v{current.version}
                  </Badge>
                  <span className="ml-2 text-xs text-muted-foreground">
                    Updated {formatDate(current.updatedAt)}
                  </span>
                </div>
              </div>
            </div>

            <Card className="overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle>Instruction text</CardTitle>
              </CardHeader>
              <CardContent className="h-[360px] p-0">
                <MonacoEditor
                  value={current.body}
                  language="markdown"
                  onChange={(body) => patchCurrent({ body })}
                  height="360px"
                />
              </CardContent>
            </Card>
          </SegmentPanel>

          <SegmentPanel value="versions" className="space-y-4">
            <StagePicker stage={stage} onChange={changeStage} />
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Compare versions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Select
                    value={leftVersion}
                    onValueChange={(v) => v && setLeftVersion(v)}
                  >
                    <SelectTrigger className="w-36" size="sm" aria-label="Left version">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {current.history.map((h) => (
                        <SelectItem key={h.version} value={h.version}>
                          v{h.version}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="self-center text-xs text-muted-foreground">
                    vs
                  </span>
                  <Select
                    value={rightVersion}
                    onValueChange={(v) => v && setRightVersion(v)}
                  >
                    <SelectTrigger className="w-36" size="sm" aria-label="Right version">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {current.history.map((h) => (
                        <SelectItem key={h.version} value={h.version}>
                          v{h.version}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="h-[280px] overflow-hidden rounded-md border border-border">
                  <MonacoDiff
                    original={leftBody}
                    modified={rightBody}
                    language="markdown"
                  />
                </div>
                <ul className="grid gap-2 sm:grid-cols-3">
                  {current.history.map((h) => (
                    <li
                      key={h.version}
                      className="rounded-md border border-border p-2 text-xs"
                    >
                      <div className="font-mono font-medium">v{h.version}</div>
                      <div className="text-muted-foreground">{h.note}</div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </SegmentPanel>

          <SegmentPanel value="compare">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Compare two requests</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Pick two finished requests to compare outcome, cost, repair tries, and time.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Select value={compareA} onValueChange={(v) => v && setCompareA(v)}>
                    <SelectTrigger className="w-64" size="sm" aria-label="Run A">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {comparableRuns.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.id} · {r.title.slice(0, 40)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={compareB} onValueChange={(v) => v && setCompareB(v)}>
                    <SelectTrigger className="w-64" size="sm" aria-label="Run B">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {comparableRuns.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.id} · {r.title.slice(0, 40)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {[runA, runB].map((run, idx) =>
                    run ? (
                      <div
                        key={run.id}
                        className="rounded-lg border border-border p-3 text-sm"
                      >
                        <div className="mb-2 flex items-center gap-2">
                          <span className="font-medium">
                            {idx === 0 ? "A" : "B"} · {run.id}
                          </span>
                          <StatusBadge status={run.status} />
                        </div>
                        <div className="line-clamp-2 text-muted-foreground">
                          {run.title}
                        </div>
                        <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <dt className="text-muted-foreground">Prompt / Rules</dt>
                            <dd className="font-mono">
                              v{run.promptVersion} / v{run.rulesVersion}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Repairs</dt>
                            <dd>{run.repairAttempts}</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Cost</dt>
                            <dd>{formatUsd(run.costUsd)}</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Duration</dt>
                            <dd>{formatDuration(run.durationSec)}</dd>
                          </div>
                        </dl>
                      </div>
                    ) : null
                  )}
                </div>
              </CardContent>
            </Card>
          </SegmentPanel>
        </SegmentTabs>
    </PageTemplate>
  );
}

function StagePicker({
  stage,
  onChange,
}: {
  stage: PromptStage;
  onChange: (stage: PromptStage) => void;
}) {
  return (
    <Tabs value={stage} onValueChange={(v) => v && onChange(v as PromptStage)}>
      <TabsList>
        {stages.map((s) => {
          const Icon = stageIcon[s];
          return (
            <TabsTrigger key={s} value={s}>
              <Icon className="size-3.5" aria-hidden="true" />
              {stageLabel[s]}
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );
}
