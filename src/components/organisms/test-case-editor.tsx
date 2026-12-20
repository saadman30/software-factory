import { useState } from "react";
import { ChevronDown, Plus, Sparkles, Trash2 } from "lucide-react";
import { Badge } from "@/components/atoms/ui/badge";
import { Button } from "@/components/atoms/ui/button";
import { Input } from "@/components/atoms/ui/input";
import {
  SpecQuietInput,
  SpecQuietTextarea,
  SpecSelect,
} from "@/components/molecules/spec-fields";
import {
  SPEC_TEST_KINDS,
  addTestCase,
  criteriaIdsForTest,
  displayTestKind,
  removeTestCase,
  setTestCriterionLinks,
  updateTestCase,
} from "@/lib/spec";
import type {
  Spec,
  SpecTestCase,
  SpecTestLevel,
  SpecTestResult,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const resultClass: Record<SpecTestResult, string> = {
  pass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  fail: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
  not_run: "bg-muted text-muted-foreground border-border",
};

export type TestDraftFields = {
  title: string;
  level: SpecTestLevel;
  customKind: string;
  expectedResult: string;
  criterionIds: string[];
};

const emptyDraft: TestDraftFields = {
  title: "",
  level: "unit",
  customKind: "",
  expectedResult: "",
  criterionIds: [],
};

function TestResultBadge({ result }: { result: SpecTestResult }) {
  return (
    <Badge variant="outline" className={cn("capitalize", resultClass[result])}>
      {result === "not_run" ? "Not run" : result}
    </Badge>
  );
}

function KindSelect({
  value,
  onChange,
  readOnly,
}: {
  value: SpecTestLevel;
  onChange: (value: SpecTestLevel) => void;
  readOnly?: boolean;
}) {
  return (
    <SpecSelect
      className="w-full"
      value={value}
      aria-label="Kind"
      disabled={readOnly}
      onChange={(e) => onChange(e.target.value as SpecTestLevel)}
    >
      {SPEC_TEST_KINDS.map((kind) => (
        <option key={kind.value} value={kind.value}>
          {kind.label}
        </option>
      ))}
    </SpecSelect>
  );
}

function CriterionChecks({
  spec,
  selected,
  onChange,
  readOnly,
}: {
  spec: Spec;
  selected: string[];
  onChange: (ids: string[]) => void;
  readOnly?: boolean;
}) {
  if (spec.acceptanceCriteria.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        No acceptance criteria yet — tests can still be added and linked later.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border/70 overflow-hidden rounded-lg border border-border/70">
      {spec.acceptanceCriteria.map((ac, index) => {
        const checked = selected.includes(ac.id);
        return (
          <li key={ac.id}>
            <label className="flex cursor-pointer items-start gap-2.5 px-3 py-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={checked}
                disabled={readOnly}
                onChange={(e) => {
                  onChange(
                    e.target.checked
                      ? [...selected, ac.id]
                      : selected.filter((id) => id !== ac.id)
                  );
                }}
              />
              <span className="min-w-0">
                <span className="mr-1.5 font-mono text-[11px] text-muted-foreground">
                  {index + 1}
                </span>
                {ac.then}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

function AddTestForm({
  spec,
  defaultCriterionIds,
  onAdd,
  onCancel,
}: {
  spec: Spec;
  defaultCriterionIds?: string[];
  onAdd: (draft: TestDraftFields) => void;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState<TestDraftFields>({
    ...emptyDraft,
    criterionIds: defaultCriterionIds ?? [],
  });

  function submit() {
    if (!draft.title.trim() || !draft.expectedResult.trim()) return;
    if (draft.level === "custom" && !draft.customKind.trim()) return;
    onAdd(draft);
    setDraft({
      ...emptyDraft,
      criterionIds: defaultCriterionIds ?? [],
    });
  }

  return (
    <div className="space-y-3 rounded-xl border border-dashed border-border bg-muted/20 p-4">
      <p className="text-sm font-medium">Add a test</p>
      <label className="block space-y-1 text-xs">
        <span className="text-muted-foreground">Title</span>
        <Input
          value={draft.title}
          placeholder="e.g. Empty license key shows inline notice"
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">Kind</span>
          <KindSelect
            value={draft.level}
            onChange={(level) => setDraft({ ...draft, level })}
          />
        </label>
        {draft.level === "custom" ? (
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">Custom kind</span>
            <Input
              value={draft.customKind}
              placeholder="visual, accessibility, PHPCS…"
              onChange={(e) =>
                setDraft({ ...draft, customKind: e.target.value })
              }
            />
          </label>
        ) : null}
      </div>
      <label className="block space-y-1 text-xs">
        <span className="text-muted-foreground">Expected result</span>
        <SpecQuietTextarea
          value={draft.expectedResult}
          rows={2}
          placeholder="What must be true for this test to pass"
          className="border-input bg-background"
          onChange={(e) =>
            setDraft({ ...draft, expectedResult: e.target.value })
          }
        />
      </label>
      <div className="space-y-1.5">
        <div className="text-xs text-muted-foreground">
          Link to acceptance criteria
        </div>
        <CriterionChecks
          spec={spec}
          selected={draft.criterionIds}
          onChange={(criterionIds) => setDraft({ ...draft, criterionIds })}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" type="button" onClick={submit}>
          <Plus className="size-3.5" />
          Add test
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

function TestCaseItem({
  spec,
  test,
  expanded,
  onToggle,
  onChange,
  onLinksChange,
  onRemove,
  readOnly,
}: {
  spec: Spec;
  test: SpecTestCase;
  expanded: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<SpecTestCase>) => void;
  onLinksChange: (criterionIds: string[]) => void;
  onRemove: () => void;
  readOnly?: boolean;
}) {
  const linkedIds = criteriaIdsForTest(spec, test.id);
  const linked = spec.acceptanceCriteria.filter((ac) =>
    linkedIds.includes(ac.id)
  );
  const panelId = `${test.id}-editor`;

  return (
    <li className="border-b border-border/70 last:border-b-0">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex w-full items-start gap-3 px-3 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-4"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium">{test.title}</p>
            <TestResultBadge result={test.lastResult} />
          </div>
          {expanded ? (
            <p className="text-xs text-muted-foreground">
              {readOnly ? "This governing spec is frozen." : "Editing this test"}
            </p>
          ) : (
            <>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {test.expectedResult}
              </p>
              <p className="text-xs text-muted-foreground">
                {displayTestKind(test)}
                {" · "}
                {test.source === "manual" ? "Manual" : "Generated"}
                {" · "}
                {linked.length === 0
                  ? "Not linked to a criterion"
                  : `Covers ${linked.length} ${linked.length === 1 ? "criterion" : "criteria"}`}
              </p>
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
      </button>

      {expanded ? (
        <div
          id={panelId}
          className="space-y-3 border-t border-border/60 bg-muted/15 px-3 py-4 sm:px-4"
        >
          <label className="block space-y-1 text-xs">
            <span className="text-muted-foreground">Title</span>
            <SpecQuietInput
              value={test.title}
              className="border-input bg-background"
              readOnly={readOnly}
              onChange={(e) => onChange({ title: e.target.value })}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Kind</span>
              <KindSelect
                value={test.level}
                readOnly={readOnly}
                onChange={(level) => onChange({ level })}
              />
            </label>
            {test.level === "custom" ? (
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">Custom kind</span>
                <SpecQuietInput
                  value={test.customKind ?? ""}
                  placeholder="visual, accessibility, PHPCS…"
                  className="border-input bg-background"
                  readOnly={readOnly}
                  onChange={(e) => onChange({ customKind: e.target.value })}
                />
              </label>
            ) : null}
          </div>
          <label className="block space-y-1 text-xs">
            <span className="text-muted-foreground">Expected result</span>
            <SpecQuietTextarea
              value={test.expectedResult}
              rows={2}
              className="border-input bg-background"
              readOnly={readOnly}
              onChange={(e) => onChange({ expectedResult: e.target.value })}
            />
          </label>
          <div className="space-y-1.5">
            <div className="text-xs text-muted-foreground">
              Linked acceptance criteria
            </div>
            <CriterionChecks
              spec={spec}
              selected={linkedIds}
              onChange={onLinksChange}
              readOnly={readOnly}
            />
          </div>
          {readOnly ? null : (
            <Button
              size="sm"
              variant="ghost"
              type="button"
              className="text-muted-foreground"
              onClick={onRemove}
            >
              <Trash2 className="size-3.5" />
              Remove test
            </Button>
          )}
        </div>
      ) : null}
    </li>
  );
}

export function SpecTestCasesEditor({
  spec,
  onChange,
  onGenerateFromScope,
  readOnly,
}: {
  spec: Spec;
  onChange: (next: Spec) => void;
  onGenerateFromScope?: () => void;
  readOnly?: boolean;
}) {
  const [adding, setAdding] = useState(!readOnly && spec.testCases.length === 0);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Scan the expected result for each test. Open a row to edit details or link criteria.
        </p>
        <div className="flex flex-wrap gap-2">
          {onGenerateFromScope && !readOnly ? (
            <Button
              size="xs"
              variant="outline"
              type="button"
              onClick={onGenerateFromScope}
            >
              <Sparkles className="size-3" />
              Generate from scope
            </Button>
          ) : null}
          {readOnly ? null : (
            <Button
              size="xs"
              variant="outline"
              type="button"
              onClick={() => setAdding(true)}
            >
              <Plus className="size-3" />
              Add test
            </Button>
          )}
        </div>
      </div>

      {adding && !readOnly ? (
        <AddTestForm
          spec={spec}
          onAdd={(draft) => {
            onChange(
              addTestCase(spec, {
                title: draft.title,
                level: draft.level,
                customKind: draft.customKind,
                expectedResult: draft.expectedResult,
                criterionIds: draft.criterionIds,
              })
            );
            setAdding(false);
          }}
          onCancel={
            spec.testCases.length > 0 ? () => setAdding(false) : undefined
          }
        />
      ) : null}

      {spec.testCases.length === 0 && !adding ? (
        <p className="text-sm text-muted-foreground">No test cases yet.</p>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
          {spec.testCases.map((test) => (
            <TestCaseItem
              key={test.id}
              spec={spec}
              test={test}
              expanded={expandedId === test.id}
              onToggle={() =>
                setExpandedId((current) => (current === test.id ? null : test.id))
              }
              onChange={(patch) => onChange(updateTestCase(spec, test.id, patch))}
              onLinksChange={(criterionIds) =>
                onChange(setTestCriterionLinks(spec, test.id, criterionIds))
              }
              onRemove={() => {
                onChange(removeTestCase(spec, test.id));
                setExpandedId((current) =>
                  current === test.id ? null : current
                );
              }}
              readOnly={readOnly}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
