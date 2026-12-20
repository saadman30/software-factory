import { useMemo, useState } from "react";
import { Check, Minus, X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/atoms/ui/sheet";
import { Badge } from "@/components/atoms/ui/badge";
import { ScrollArea } from "@/components/atoms/ui/scroll-area";
import type { CheckName, CheckResult, Finding } from "@/lib/types";
import { checkCopy } from "@/lib/copy";
import { cn } from "@/lib/utils";

const CHECK_ORDER: CheckName[] = [
  "PHPCS",
  "PHPStan",
  "Plugin Check",
  "PHPUnit",
  "Boot test",
  "Security rules",
];

export function VerifyMatrix({ attempts }: { attempts: CheckResult[] }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<{
    attempt: number;
    check: CheckName;
    findings: Finding[];
  } | null>(null);

  const maxAttempt = Math.max(...attempts.map((a) => a.attempt), 1);

  const findingsByKey = useMemo(() => {
    const map = new Map<string, Finding[]>();
    for (const attempt of attempts) {
      for (const check of attempt.checks) {
        map.set(`${attempt.attempt}:${check.name}`, check.findings);
      }
    }
    return map;
  }, [attempts]);

  function openFindings(attempt: number, check: CheckName, findings: Finding[]) {
    if (!findings.length) return;
    setSelected({ attempt, check, findings });
    setOpen(true);
  }

  return (
    <>
      <div className="space-y-2 md:hidden">
        {CHECK_ORDER.map((checkName) => {
          const latest = [...attempts].reverse().find((attempt) =>
            attempt.checks.some((check) => check.name === checkName)
          );
          const check = latest?.checks.find((item) => item.name === checkName);
          const status = check?.status ?? "skipped";
          const findings = check?.findings ?? [];
          const clickable = status === "fail" && findings.length > 0;
          const copy = checkCopy[checkName];
          return (
            <button
              key={checkName}
              type="button"
              disabled={!clickable}
              onClick={() =>
                latest && openFindings(latest.attempt, checkName, findings)
              }
              className={cn(
                "flex w-full items-start justify-between gap-3 rounded-xl border border-border bg-card p-3 text-left",
                clickable && "hover:bg-muted/40"
              )}
            >
              <span>
                <span className="block text-sm font-medium">{copy.label}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {copy.help}
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-md border px-2 py-1 text-xs",
                  status === "pass" &&
                    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                  status === "fail" &&
                    "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400",
                  status === "skipped" &&
                    "border-border bg-muted/40 text-muted-foreground"
                )}
              >
                {status === "pass" ? "Passed" : status === "fail" ? "Failed" : "Skipped"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-xs text-muted-foreground">
              <th className="px-3 py-2 font-medium">Check</th>
              {Array.from({ length: maxAttempt }, (_, i) => (
                <th key={i} className="px-3 py-2 font-medium">
                  Try {i + 1}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CHECK_ORDER.map((checkName) => (
              <tr key={checkName} className="border-b border-border last:border-0">
                <td className="px-3 py-2">
                  <div className="font-medium">{checkCopy[checkName].label}</div>
                  <div className="text-xs text-muted-foreground">
                    {checkCopy[checkName].help}
                  </div>
                </td>
                {Array.from({ length: maxAttempt }, (_, i) => {
                  const attempt = attempts.find((a) => a.attempt === i + 1);
                  const check = attempt?.checks.find((c) => c.name === checkName);
                  const status = check?.status ?? "skipped";
                  const findings = findingsByKey.get(`${i + 1}:${checkName}`) ?? [];
                  const clickable = status === "fail" && findings.length > 0;
                  return (
                    <td key={i} className="px-3 py-2">
                      <button
                        type="button"
                        disabled={!clickable}
                        onClick={() =>
                          openFindings(i + 1, checkName, findings)
                        }
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs",
                          status === "pass" &&
                            "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                          status === "fail" &&
                            "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
                          status === "skipped" &&
                            "border-border bg-muted/40 text-muted-foreground",
                          clickable && "cursor-pointer hover:brightness-110"
                        )}
                      >
                        {status === "pass" ? (
                          <Check className="size-3.5" />
                        ) : status === "fail" ? (
                          <X className="size-3.5" />
                        ) : (
                          <Minus className="size-3.5" />
                        )}
                        {status === "pass" ? "Passed" : status === "fail" ? "Failed" : "Skipped"}
                        {findings.length > 0 ? (
                          <span className="opacity-70">({findings.length})</span>
                        ) : null}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>
              {selected ? checkCopy[selected.check].label : "Check"} · Try{" "}
              {selected?.attempt}
            </SheetTitle>
            <SheetDescription>
              Findings from verification. Resolved items are marked when fixed
              in a later attempt.
            </SheetDescription>
          </SheetHeader>
          <ScrollArea className="h-[calc(100%-5rem)] px-4 pb-4">
            <ul className="space-y-3">
              {selected?.findings.map((f, idx) => (
                <li
                  key={`${f.file}-${f.line}-${idx}`}
                  className="rounded-lg border border-border p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {f.rule}
                    </Badge>
                    <Badge
                      variant="secondary"
                      className="capitalize text-[10px]"
                    >
                      {f.severity}
                    </Badge>
                    {f.resolvedInAttempt ? (
                      <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px]">
                        Resolved in attempt {f.resolvedInAttempt}
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="text-[10px]">
                        Unresolved
                      </Badge>
                    )}
                  </div>
                  <p className="mt-2 text-sm">{f.message}</p>
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                    {f.file}:{f.line}
                  </p>
                </li>
              ))}
            </ul>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </>
  );
}
