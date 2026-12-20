import { FileCode2 } from "lucide-react";
import { SpecSectionLabel } from "@/components/molecules/spec-fields";
import type { KnowledgeSnapshot } from "@/lib/types";

export function KnowledgeSnapshotView({ snapshot }: { snapshot: KnowledgeSnapshot }) {
  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
        <div className="space-y-2 px-4 py-4 sm:px-5">
          <SpecSectionLabel>How it works</SpecSectionLabel>
          <p className="text-sm leading-relaxed text-foreground sm:text-[15px]">
            {snapshot.howItWorks}
          </p>
        </div>
        <div className="grid border-t border-border/70 sm:grid-cols-2">
          <div className="space-y-2 px-4 py-4 sm:px-5">
            <SpecSectionLabel>In scope</SpecSectionLabel>
            {snapshot.scope.length === 0 ? (
              <p className="text-sm text-muted-foreground">None listed.</p>
            ) : (
              <ul className="space-y-1.5">
                {snapshot.scope.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground/35" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-2 border-t border-border/70 px-4 py-4 sm:border-t-0 sm:border-l sm:px-5">
            <SpecSectionLabel>Out of scope</SpecSectionLabel>
            {snapshot.nonGoals.length === 0 ? (
              <p className="text-sm text-muted-foreground">None listed.</p>
            ) : (
              <ul className="space-y-1.5">
                {snapshot.nonGoals.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground/35" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">What “done” looks like</h2>
          <p className="text-sm text-muted-foreground">
            Each item is a starting situation, an action, and the expected result.
          </p>
        </div>
        {snapshot.acceptanceCriteria.length === 0 ? (
          <p className="rounded-xl border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
            No acceptance criteria recorded yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {snapshot.acceptanceCriteria.map((ac) => (
              <li key={ac.id} className="rounded-xl border border-border bg-card px-4 py-3 shadow-soft">
                <p className="text-sm leading-relaxed">
                  <span className="font-medium">Given</span> {ac.given}{" "}
                  <span className="font-medium">when</span> {ac.when}{" "}
                  <span className="font-medium">then</span> {ac.then}
                </p>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {ac.category.replace("_", " ")} · {ac.priority}
                  {ac.testCaseIds?.length ? ` · tests ${ac.testCaseIds.join(", ")}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {snapshot.testCases.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Tests</h2>
          <ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border bg-card">
            {snapshot.testCases.map((test) => (
              <li key={test.id} className="px-4 py-3">
                <p className="text-sm font-medium">{test.title}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{test.expectedResult}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {[test.level, test.lastResult, test.file].filter(Boolean).join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {snapshot.decisions.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Decisions</h2>
          <ul className="space-y-2">
            {snapshot.decisions.map((decision) => (
              <li key={decision.id} className="rounded-xl border border-border bg-card px-4 py-3">
                <p className="text-sm font-medium">{decision.question}</p>
                <p className="mt-1 text-sm text-muted-foreground">{decision.decision}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {snapshot.contextFiles.length > 0 ? (
        <section className="space-y-2">
          <SpecSectionLabel>Context files</SpecSectionLabel>
          <ul className="space-y-1.5">
            {snapshot.contextFiles.map((file) => (
              <li key={file} className="flex items-start gap-1.5 font-mono text-xs text-muted-foreground">
                <FileCode2 className="mt-0.5 size-3 shrink-0" />
                <span className="break-all">{file}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
