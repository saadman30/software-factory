import { useState } from "react";
import { Shield } from "lucide-react";
import { Link } from "@/components/atoms/link";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { Button } from "@/components/atoms/ui/button";
import { Badge } from "@/components/atoms/ui/badge";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";
import { LockedPage } from "@/components/molecules/locked-page";
import { useFactory } from "@/providers/factory-provider";
import { getFactorySecurity, getPluginCatalog } from "@/lib/data";
import { formatDateTime, formatUsd } from "@/lib/format";
import { useTabParam } from "@/hooks/use-tab-param";
import { PersonAvatar } from "@/components/atoms/person-avatar";
import { RelativeTime } from "@/components/atoms/relative-time";
import type { FactoryPermission } from "@/lib/ops-types";

const tabs = ["people", "security", "cost", "audit", "plugins"] as const;

const permissionLabel: Record<string, string> = {
  create_request: "Write a requirement",
  answer_clarify: "Answer questions",
  approve_plan: "Approve a plan",
  review: "Review",
  merge: "Merge",
  merge_high_risk: "Merge high-risk work",
  assign: "Assign owners",
  operate_queue: "Pause or cancel",
  edit_rules: "Edit rules",
  edit_instructions: "Edit instructions",
  promote_pack: "Promote a pack",
  run_evals: "Run evals",
  release: "Release",
  rollback: "Roll back",
  kill_switch: "Stop the factory",
  view_audit: "Read the audit log",
  edit_spec: "Write a requirement",
  approve_spec: "Approve a requirement",
  request_factory_run: "Request a factory run",
  publish_knowledge: "Publish a spec",
};

const permissionOrder = Object.keys(permissionLabel) as FactoryPermission[];

export function GovernancePage() {
  const [tab, setTab] = useTabParam(tabs, "people");
  const [confirmStop, setConfirmStop] = useState(false);
  const {
    users,
    currentUser,
    factoryStopped,
    setFactoryStopped,
    can,
    audit,
    costPolicy,
    setSelectedPluginId,
  } = useFactory();
  const security = getFactorySecurity();
  const plugins = getPluginCatalog();

  if (!can("view_audit") && !can("kill_switch")) {
    return (
      <LockedPage
        title="Governance is locked"
        reason="People, security, cost, and the audit log need an engineering lead."
      />
    );
  }

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Factory setup"
          title="Governance"
          description="Who can do what, how the factory is secured, what it may spend, and the record of every decision."
          icon={<Shield className="size-5" aria-hidden="true" />}
          actions={
            <Button
              variant={factoryStopped ? "default" : "outline"}
              disabled={!can("kill_switch")}
              onClick={() => setConfirmStop(true)}
            >
              {factoryStopped ? "Start the factory" : "Stop the factory"}
            </Button>
          }
        />
      }
    >
        <div
          className={
            factoryStopped
              ? "rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm"
              : "rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm"
          }
        >
          {factoryStopped
            ? "The factory is stopped. Plans and merges wait until an engineering lead starts it again."
            : `The factory is running. Preview identity: ${currentUser.name}. Production sign-in is separate from this switcher.`}
        </div>

        <SegmentTabs
          value={tab}
          onValueChange={(next) => setTab(next as (typeof tabs)[number])}
          items={[
            { value: "people", label: "People" },
            { value: "security", label: "Factory security" },
            { value: "cost", label: "Cost" },
            { value: "audit", label: "Audit" },
            { value: "plugins", label: "Plugins" },
          ]}
        >
          <SegmentPanel value="people">
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-border text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Person</th>
                    <th className="px-3 py-2 font-medium">Last active</th>
                    {permissionOrder.map((permission) => (
                      <th key={permission} className="px-2 py-2 font-medium">
                        {permissionLabel[permission]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id} className="border-t border-border">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <PersonAvatar name={user.name} className="size-8 text-xs" />
                          <div>
                            <p className="font-medium">{user.name}</p>
                            <p className="text-xs text-muted-foreground">{user.title}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">
                        {user.lastActiveAt ? <RelativeTime iso={user.lastActiveAt} /> : "—"}
                      </td>
                      {permissionOrder.map((permission) => (
                        <td key={permission} className="px-2 py-2 text-center">
                          {user.permissions.includes(permission) ? "Yes" : "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SegmentPanel>

          <SegmentPanel value="security" className="space-y-3">
            <SecurityRow label="Agent identity" value={security.agentIdentity} />
            <SecurityRow label="Sandbox" value={security.sandboxPolicy} />
            <SecurityRow label="Network" value={security.egress} />
            <SecurityRow label="Secrets" value={security.secrets} />
            <SecurityRow label="Untrusted intake" value={security.injectionDefense} />
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="font-medium">Allowed tools</p>
              <ul className="mt-2 list-inside list-disc text-sm text-muted-foreground">
                {security.toolScope.map((tool) => (
                  <li key={tool}>{tool}</li>
                ))}
              </ul>
            </div>
          </SegmentPanel>

          <SegmentPanel value="cost" className="grid gap-3 sm:grid-cols-2">
            <SecurityRow label="Request cap" value={formatUsd(costPolicy.requestCapUsd)} />
            <SecurityRow
              label="This week"
              value={`${formatUsd(costPolicy.weeklySpendUsd)} of ${formatUsd(costPolicy.weeklyBudgetUsd)}`}
            />
            <SecurityRow label="Default model" value={costPolicy.fallbackModel} />
            <SecurityRow label="High-risk model" value={costPolicy.highRiskModel} />
          </SegmentPanel>

          <SegmentPanel value="audit">
            <ul className="overflow-hidden rounded-xl border border-border bg-card">
              {audit.map((event, index) => (
                <li key={event.id} className={index > 0 ? "border-t border-border px-4 py-3" : "px-4 py-3"}>
                  <p className="font-medium">
                    {event.action} · {event.target}
                  </p>
                  <p className="text-sm text-muted-foreground">{event.detail}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {event.actor} · {formatDateTime(event.at)}
                  </p>
                </li>
              ))}
            </ul>
          </SegmentPanel>

          <SegmentPanel value="plugins" className="space-y-3">
            {plugins.map((plugin) => (
              <div key={plugin.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium">{plugin.name}</p>
                  <Badge variant="outline" className="capitalize">
                    {plugin.status}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{plugin.summary}</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  nativeButton={false}
                  render={
                    <Link
                      href="/specs"
                      onClick={() => setSelectedPluginId(plugin.id)}
                    />
                  }
                >
                  Open {plugin.name} current specs
                </Button>
              </div>
            ))}
          </SegmentPanel>
        </SegmentTabs>
      <ConfirmDialog
        open={confirmStop}
        title={factoryStopped ? "Start the factory?" : "Stop the factory?"}
        description={
          factoryStopped
            ? "Plans, runs, and merges can continue."
            : "New runs and merges wait until an engineering lead starts the factory again."
        }
        confirmLabel={factoryStopped ? "Start the factory" : "Stop the factory"}
        tone={factoryStopped ? "default" : "destructive"}
        typedConfirm={factoryStopped ? undefined : "STOP"}
        onOpenChange={setConfirmStop}
        onConfirm={() => setFactoryStopped(!factoryStopped)}
      />
    </PageTemplate>
  );
}

function SecurityRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}
