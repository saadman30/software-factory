import { useState } from "react";
import { Boxes, Check, Copy, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/atoms/ui/badge";
import { Button } from "@/components/atoms/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/atoms/ui/card";
import { buildMcpHandoff, MCP_HANDOFF_TOOLS } from "@/lib/mcp-handoff";
import type { Run, Spec } from "@/lib/types";

const CURSOR_CONFIG = `{
  "mcpServers": {
    "plugin-factory": {
      "command": "node",
      "args": ["./tools/factory-mcp/dist/index.js"]
    }
  }
}`;

const CODEX_CONFIG = `[mcp_servers.plugin_factory]
command = "node"
args = ["./tools/factory-mcp/dist/index.js"]`;

export function McpHandoffPanel({ run, spec }: { run: Run; spec?: Spec }) {
  const [copied, setCopied] = useState(false);
  const handoff = buildMcpHandoff(run, spec);

  async function copyHandoff() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(handoff, null, 2));
      setCopied(true);
      toast.success("Handoff JSON copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not access the clipboard");
    }
  }

  return (
    <Card className="border-primary/25">
      <CardHeader className="gap-2 pb-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary"><Boxes className="size-4" /></div>
          <div className="space-y-1">
            <CardTitle>Local build handoff</CardTitle>
            <CardDescription>Approved context for Codex or Cursor through a project-local MCP server.</CardDescription>
          </div>
        </div>
        <Badge variant="outline">UI prototype · MCP not connected</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          <ConfigCard title="Cursor · .cursor/mcp.json" code={CURSOR_CONFIG} />
          <ConfigCard title="Codex · .codex/config.toml" code={CODEX_CONFIG} />
        </div>
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Proposed MCP contract · v{handoff.protocolVersion}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {MCP_HANDOFF_TOOLS.map((tool) => (
                <div key={tool.name} className="rounded-lg border border-border px-3 py-2">
                  <div className="flex items-center gap-2">
                    <code className="text-xs font-semibold">{tool.name}</code>
                    <Badge variant="outline" className="text-[10px]">{tool.access}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{tool.purpose}</p>
                  {tool.name === "factory_report_build" ? (
                    <p className="mt-1 text-[11px] text-muted-foreground">Report shape: commit SHA · changed files · named checks · blockers</p>
                  ) : null}
                </div>
              ))}
            </div>
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
              Handoff is scoped to the local checkout. Merge and publish stay human-gated.
            </p>
          </div>
          <Button variant="outline" onClick={copyHandoff}>
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? "Copied" : "Copy handoff JSON"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ConfigCard({ title, code }: { title: string; code: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-muted/25 p-3">
      <p className="mb-2 text-xs font-medium">{title}</p>
      <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-muted-foreground">{code}</pre>
      <p className="mt-2 text-[11px] text-muted-foreground">Illustrative config; local MCP package is not implemented yet.</p>
    </div>
  );
}
