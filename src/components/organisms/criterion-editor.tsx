import { useState } from "react";
import { AlertTriangle, ChevronDown, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/atoms/ui/badge";
import { Button } from "@/components/atoms/ui/button";
import {
  SpecQuietTextarea,
  SpecSelect,
} from "@/components/molecules/spec-fields";
import {
  addAcceptanceCriterion,
  displayTestKind,
  findingsForCriterion,
  removeAcceptanceCriterion,
  testsForCriterion,
  updateAcceptanceCriterion,
} from "@/lib/spec";
import type {
  Spec,
  SpecAcceptanceCriterion,
  SpecCriterionCategory,
  SpecLintFinding,
  SpecPriority,
  SpecTestCase,
  SpecTestResult,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const categoryLabel: Record<SpecCriterionCategory, string> = {
  happy_path: "Happy path",
  negative: "Negative",
  security: "Security",
  boundary: "Boundary",
};

const resultClass: Record<SpecTestResult, string> = {
  pass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  fail: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
  not_run: "bg-muted text-muted-foreground border-border",
};

export type CriterionDraftFields = {
  given: string;
  when: string;
  then: string;
  category: SpecCriterionCategory;
  priority: SpecPriority;
};

const emptyDraft: CriterionDraftFields = {
  given: "",
  when: "",
  then: "",
  category: "happy_path",
  priority: "must",
};

const gherkinFields = [
  ["given", "Given", "The starting situation"],
  ["when", "When", "The action"],
  ["then", "Then", "The expected result"],
] as const;

function TestResultBadge({ result }: { result: SpecTestResult }) {
  return (
    <Badge variant="outline" className={cn("capitalize", resultClass[result])}>
      {result === "not_run" ? "Not run" : result}
    </Badge>
  );
}

function testCoverageCopy(tests: SpecTestCase[]) {
  if (tests.length === 0) return { label: "No tests linked", tone: "warn" as const };
  const failed = tests.filter((t) => t.lastResult === "fail").length;
  const passed = tests.filter((t) => t.lastResult === "pass").length;
  if (failed > 0) {
    return {
      label: `${failed} test${failed === 1 ? "" : "s"} failed`,
      tone: "fail" as const,
    };
  }
  if (passed === tests.length) {
    return {
      label: `${tests.length} test${tests.length === 1 ? "" : "s"} passed`,
      tone: "ok" as const,
    };
  }
  return {
    label: `${tests.length} test${tests.length === 1 ? "" : "s"} linked`,
    tone: "muted" as const,
  };
}

function GherkinFields({
  values,
  onChange,
  readOnly,
}: {
  values: Pick<CriterionDraftFields, "given" | "when" | "then">;
  onChange: (key: "given" | "when" | "then", value: string) => void;
  readOnly?: boolean;
}) {
  return (
    <div className="space-y-2">
      {gherkinFields.map(([key, label, hint]) => (
        <label key={key} className="grid grid-cols-[3.25rem_1fr] items-start gap-2 text-sm">
          <span className="pt-1.5 text-xs font-semibold text-muted-foreground">
            {label}
            <span className="sr-only"> — {hint}</span>
          </span>
          <SpecQuietTextarea
            value={values[key]}
            rows={1}
            placeholder={hint}
            aria-label={`${label} — ${hint}`}
            className="border-border/70 bg-background hover:bg-background"
            readOnly={readOnly}
            onChange={(e) => onChange(key, e.target.value)}
          />
        </label>
      ))}
    </div>
  );
}

function MetaSelects({
  category,
  priority,
  onCategory,
  onPriority,
  readOnly,
}: {
  category: SpecCriterionCategory;
  priority: SpecPriority;
  onCategory: (value: SpecCriterionCategory) => void;
  onPriority: (value: SpecPriority) => void;
  readOnly?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
        Category
        <SpecSelect
          value={category}
          aria-label="Category"
          disabled={readOnly}
          onChange={(e) => onCategory(e.target.value as SpecCriterionCategory)}
        >
          {(Object.keys(categoryLabel) as SpecCriterionCategory[]).map((c) => (
            <option key={c} value={c}>
              {categoryLabel[c]}
            </option>
          ))}
        </SpecSelect>
      </label>
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
        Priority
        <SpecSelect
          value={priority}
          aria-label="Priority"
          disabled={readOnly}
          onChange={(e) => onPriority(e.target.value as SpecPriority)}
        >
          <option value="must">Must</option>
          <option value="should">Should</option>
        </SpecSelect>
      </label>
    </div>
  );
}

function AddCriterionForm({
  onAdd,
  onCancel,
}: {
  onAdd: (draft: CriterionDraftFields) => void;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState<CriterionDraftFields>(emptyDraft);

  function submit() {
    if (!draft.given.trim() || !draft.when.trim() || !draft.then.trim()) return;
    onAdd(draft);
    setDraft(emptyDraft);
  }

  return (
    <div className="space-y-3 rounded-xl border border-dashed border-border bg-muted/20 p-4">
      <p className="text-sm font-medium">Add a “done” item</p>
      <GherkinFields
        values={draft}
        onChange={(key, value) => setDraft({ ...draft, [key]: value })}
      />
      <MetaSelects
        category={draft.category}
        priority={draft.priority}
        onCategory={(category) => setDraft({ ...draft, category })}
        onPriority={(priority) => setDraft({ ...draft, priority })}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          type="button"
          onClick={submit}
          disabled={
            !draft.given.trim() || !draft.when.trim() || !draft.then.trim()
          }
        >
          <Plus className="size-3.5" />
          Add criterion
        </Button>
        {onCancel ? (
          <Button size="sm" variant="outline" type="button" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function CriterionItem({
  index,
  criterion,
  tests,
  findings,
  expanded,
  onToggle,
  onChange,
  onAddTest,
  onRemove,
  readOnly,
}: {
  index: number;
  criterion: SpecAcceptanceCriterion;
  tests: SpecTestCase[];
  findings: SpecLintFinding[];
  expanded: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<SpecAcceptanceCriterion>) => void;
  onAddTest: () => void;
  onRemove: () => void;
  readOnly?: boolean;
}) {
  const coverage = testCoverageCopy(tests);
  const panelId = `${criterion.id}-editor`;

  return (
    <li className="border-b border-border/70 last:border-b-0">
      <div className="flex items-start gap-2 px-3 py-3 sm:px-4">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={onToggle}
          className="min-w-0 flex-1 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 w-5 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-sm leading-relaxed font-medium text-foreground">
                {criterion.then || "Untitled criterion"}
              </p>
              {expanded ? (
                <p className="text-xs text-muted-foreground">
                  {readOnly ? "This governing spec is frozen." : "Editing this item"}
                </p>
              ) : (
                <>
                  <dl className="grid grid-cols-[3.25rem_1fr] gap-x-2 gap-y-0.5 text-sm text-muted-foreground">
                    <dt className="font-medium">Given</dt>
                    <dd className="leading-relaxed">{criterion.given}</dd>
                    <dt className="font-medium">When</dt>
                    <dd className="leading-relaxed">{criterion.when}</dd>
                  </dl>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <Badge variant="secondary">{categoryLabel[criterion.category]}</Badge>
                    <Badge variant="outline">
                      {criterion.priority === "must" ? "Must" : "Should"}
                    </Badge>
                    <span
                      className={cn(
                        "text-xs",
                        coverage.tone === "warn" && "text-amber-800 dark:text-amber-300",
                        coverage.tone === "fail" && "text-red-700 dark:text-red-400",
                        coverage.tone === "ok" && "text-emerald-700 dark:text-emerald-400",
                        coverage.tone === "muted" && "text-muted-foreground"
                      )}
                    >
                      {coverage.label}
                    </span>
                    {findings.length > 0 ? (
                      <span className="inline-flex items-center gap-1 text-xs text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="size-3" aria-hidden="true" />
                        {findings.length} note{findings.length === 1 ? "" : "s"}
                      </span>
                    ) : null}
                  </div>
                </>
              )}
            </div>
            <ChevronDown
              className={cn(
                "mt-1 size-4 shrink-0 text-muted-foreground transition-transform",
                expanded && "rotate-180"
              )}
              aria-hidden="true"
            />
          </div>
        </button>
      </div>

      {expanded ? (
        <div id={panelId} className="space-y-4 border-t border-border/60 bg-muted/15 px-3 py-4 sm:px-4">
          <GherkinFields
            values={criterion}
            readOnly={readOnly}
            onChange={(key, value) => onChange({ [key]: value })}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <MetaSelects
              category={criterion.category}
              priority={criterion.priority}
              readOnly={readOnly}
              onCategory={(category) => onChange({ category })}
              onPriority={(priority) => onChange({ priority })}
            />
            {readOnly ? null : (
              <Button
                size="sm"
                variant="ghost"
                type="button"
                className="text-muted-foreground"
                onClick={onRemove}
              >
                <Trash2 className="size-3.5" />
                Remove
              </Button>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">Linked tests</p>
              {readOnly ? null : (
                <Button size="xs" variant="outline" type="button" onClick={onAddTest}>
                  <Plus className="size-3" />
                  Add test
                </Button>
              )}
            </div>
            {tests.length === 0 ? (
              <p className="text-xs text-muted-foreground">No tests linked yet.</p>
            ) : (
              <ul className="divide-y divide-border/70 overflow-hidden rounded-lg border border-border/70 bg-background">
                {tests.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-start justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-medium">{t.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {displayTestKind(t)}
                      </div>
                    </div>
                    <TestResultBadge result={t.lastResult} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {findings.length > 0 ? (
            <div className="space-y-2">
              {findings.map((f) => (
                <div
                  key={f.id}
                  className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs"
                >
                  <div className="flex items-start gap-1.5 font-medium text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                    {f.message}
                  </div>
                  <p className="mt-1 text-muted-foreground">{f.suggestion}</p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function SpecAcceptanceCriteriaEditor({
  spec,
  findings,
  onChange,
  onAddTest,
  readOnly,
}: {
  spec: Spec;
  findings: SpecLintFinding[];
  onChange: (next: Spec) => void;
  onAddTest?: (criterionId: string) => void;
  readOnly?: boolean;
}) {
  const [adding, setAdding] = useState(!readOnly && spec.acceptanceCriteria.length === 0);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {spec.acceptanceCriteria.length} item{spec.acceptanceCriteria.length === 1 ? "" : "s"}
        </p>
        {readOnly ? null : (
          <Button
            size="xs"
            variant="outline"
            type="button"
            onClick={() => setAdding(true)}
          >
            <Plus className="size-3" />
            Add criterion
          </Button>
        )}
      </div>

      {adding && !readOnly ? (
        <AddCriterionForm
          onAdd={(draft) => {
            onChange(addAcceptanceCriterion(spec, draft));
            setAdding(false);
          }}
          onCancel={
            spec.acceptanceCriteria.length > 0
              ? () => setAdding(false)
              : undefined
          }
        />
      ) : null}

      {spec.acceptanceCriteria.length === 0 && !adding ? (
        <p className="text-sm text-muted-foreground">
          No acceptance criteria yet. Add one by hand.
        </p>
      ) : (
        <ol className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
          {spec.acceptanceCriteria.map((ac, index) => (
            <CriterionItem
              key={ac.id}
              index={index}
              criterion={ac}
              tests={testsForCriterion(spec, ac)}
              findings={findingsForCriterion(findings, ac.id)}
              expanded={expandedId === ac.id}
              onToggle={() =>
                setExpandedId((current) => (current === ac.id ? null : ac.id))
              }
              onChange={(patch) =>
                onChange(updateAcceptanceCriterion(spec, ac.id, patch))
              }
              onAddTest={() => onAddTest?.(ac.id)}
              onRemove={() => {
                onChange(removeAcceptanceCriterion(spec, ac.id));
                setExpandedId((current) => (current === ac.id ? null : current));
              }}
              readOnly={readOnly}
            />
          ))}
        </ol>
      )}
    </div>
  );
}
