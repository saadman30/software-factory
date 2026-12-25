import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/atoms/ui/dialog";
import { Input } from "@/components/atoms/ui/input";
import { useRuns } from "@/providers/runs-provider";
import { useFactory } from "@/providers/factory-provider";
import { groupRequests } from "@/lib/requests";
import { getRules } from "@/lib/data";
import { paths } from "@/lib/paths";
import { canSeeNavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";

type Hit = { id: string; label: string; hint: string; href: string };

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const { runs, specs, getKnowledge, getTraces } = useRuns();
  const { users, can } = useFactory();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items: Hit[] = [
      { id: "home", label: "Inbox", hint: "Home", href: paths.home },
      { id: "requirements", label: "Requirements", hint: "Work list", href: paths.requirements },
      { id: "queue", label: "Queue", hint: "Factory runs", href: paths.queue },
      { id: "incoming", label: "Incoming", hint: "Untriaged signals", href: paths.incoming },
      { id: "new", label: "Write a requirement", hint: "Intake", href: paths.newRequirement },
      { id: "specs", label: "Specs", hint: "How FormFlow works today", href: paths.specs },
      { id: "releases", label: "Releases", hint: "Ship", href: paths.releases },
      { id: "rules", label: "Safety rules", hint: "Setup", href: paths.rules },
      { id: "evals", label: "Evals", hint: "Setup", href: paths.evals },
      { id: "performance", label: "Performance", hint: "Observe", href: paths.performance },
      { id: "traces", label: "Traces", hint: "Observe", href: paths.traces },
      { id: "governance", label: "Governance", hint: "Setup", href: paths.governance },
      { id: "instructions", label: "Instructions", hint: "Setup", href: paths.instructions },
    ].filter((item) => canSeeNavItem(item.href, can));
    for (const spec of specs) {
      items.push({
        id: spec.id,
        label: spec.title,
        hint: `${spec.status.replace("_", " ")}`,
        href: paths.requirement(spec.id),
      });
    }
    for (const request of groupRequests(runs)) {
      if (request.latest.status === "draft" || request.latest.status === "ready") continue;
      items.push({
        id: request.latest.id,
        label: request.latest.title,
        hint: `Factory run · ${request.latest.status.replace("_", " ")}`,
        href: paths.queueRun(request.latest.id),
      });
    }
    for (const article of getKnowledge().articles) {
      items.push({
        id: article.id,
        label: article.title,
        hint: "Spec",
        href: paths.spec(article.id),
      });
    }
    for (const trace of getTraces().slice(0, 20)) {
      items.push({
        id: trace.traceId,
        label: trace.name,
        hint: `Trace · ${trace.runId}`,
        href: paths.trace(trace.traceId),
      });
    }
    for (const rule of getRules()) {
      items.push({
        id: rule.id,
        label: rule.name,
        hint: `Rule · ${rule.category}`,
        href: `${paths.rules}?q=${encodeURIComponent(rule.name)}`,
      });
    }
    if (can("view_audit")) {
      for (const user of users) {
        items.push({
          id: user.id,
          label: user.name,
          hint: user.title,
          href: `${paths.governance}?tab=people`,
        });
      }
    }
    if (!q) return items.slice(0, 12);
    return items.filter((item) => `${item.label} ${item.hint}`.toLowerCase().includes(q)).slice(0, 20);
  }, [can, getKnowledge, getTraces, query, runs, users]);
  const current = hits.length === 0 ? 0 : Math.min(active, hits.length - 1);

  function go(hit: Hit) {
    onOpenChange(false);
    setQuery("");
    navigate(hit.href);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-3 sm:max-w-lg" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Jump to</DialogTitle>
          <DialogDescription>Search requirements, factory runs, specs, traces, rules, and people.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            placeholder="Search the factory…"
            className="h-10 pl-9"
            aria-label="Search the factory"
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((value) => Math.min(hits.length - 1, value + 1));
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((value) => Math.max(0, value - 1));
              }
              if (event.key === "Enter" && hits[current]) {
                event.preventDefault();
                go(hits[current]!);
              }
            }}
          />
        </div>
        <ul className="max-h-72 overflow-y-auto rounded-lg border border-border">
          {hits.length === 0 ? (
            <li className="px-3 py-4 text-sm text-muted-foreground">No matches.</li>
          ) : (
            hits.map((hit, index) => (
              <li key={hit.id}>
                <button
                  type="button"
                  className={cn(
                    "flex w-full flex-col items-start px-3 py-2 text-left text-sm",
                    index === current ? "bg-muted" : "hover:bg-muted/60"
                  )}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => go(hit)}
                >
                  <span className="font-medium">{hit.label}</span>
                  <span className="text-xs text-muted-foreground">{hit.hint}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

export function useCommandPalette() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return { open, setOpen };
}
