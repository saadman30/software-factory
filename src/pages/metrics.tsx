import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CircleCheck,
  CircleDollarSign,
  Clock,
  LayoutDashboard,
  Pencil,
  RefreshCw,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { IconTile } from "@/components/atoms/icon-tile";
import { SegmentPanel, SegmentTabs } from "@/components/molecules/segment-tabs";
import { formatPercent, formatUsd } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/atoms/ui/table";
import { getDoraMetrics, getMetrics } from "@/lib/data";
import { useTabParam } from "@/hooks/use-tab-param";
import { Link } from "@/components/atoms/link";
import { paths } from "@/lib/paths";

const PIE_COLORS = [
  "oklch(0.68 0.14 165)",
  "oklch(0.58 0.18 268)",
  "oklch(0.72 0.12 200)",
  "oklch(0.64 0.18 25)",
];

const metricTabs = ["quality", "cost", "failures"] as const;
type MetricTab = (typeof metricTabs)[number];

function Kpi({
  label,
  value,
  hint,
  icon: Icon,
  href,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  href?: string;
}) {
  const body = (
    <Card size="sm">
      <CardHeader className="pb-0">
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="text-xs font-medium text-muted-foreground">
            {label}
          </CardTitle>
          <IconTile className="size-8">
            <Icon className="size-3.5" aria-hidden="true" />
          </IconTile>
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-semibold tracking-tight">{value}</div>
        {hint ? (
          <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div>
        ) : null}
      </CardContent>
    </Card>
  );
  return href ? (
    <Link href={href} className="block hover-surface">
      {body}
    </Link>
  ) : (
    body
  );
}

function ChartCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent className="h-[240px]">{children}</CardContent>
    </Card>
  );
}

export function MetricsPage() {
  const metrics = getMetrics();
  const a = metrics.aggregates;
  const [tab, setTab] = useTabParam(metricTabs, "quality");

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Insights"
          title="Performance"
          icon={<LayoutDashboard className="size-5" aria-hidden="true" />}
          description="How well the factory has been turning requests into checked pull requests over the last 8 weeks."
        />
      }
    >
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          <Kpi label="Lead time to live" value={`${getDoraMetrics().leadTimeHours}h`} hint="Request to a healthy release" icon={Clock} href={paths.releases} />
          <Kpi label="Deploys per week" value={String(getDoraMetrics().deployFrequencyPerWeek)} icon={CircleCheck} href={paths.releases} />
          <Kpi label="Change fail rate" value={formatPercent(getDoraMetrics().changeFailRate)} icon={ShieldAlert} href={`${paths.requests}?filter=failed`} />
          <Kpi label="Recovery time" value={`${getDoraMetrics().recoveryHours}h`} icon={RefreshCw} href={paths.releases} />
          <Kpi label="Rework rate" value={formatPercent(getDoraMetrics().reworkRate)} icon={Pencil} href={`${paths.requests}?view=needs_review`} />
        </div>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          <Kpi
            label="Ready on the first try"
            value={formatPercent(a.passRateFirstAttempt)}
            hint="Changes that passed checks without a repair"
            icon={CircleCheck}
            href={`${paths.requests}?filter=done`}
          />
          <Kpi
            label="Average repair tries"
            value={a.avgRepairAttempts.toFixed(1)}
            hint="How often the factory had to fix its own work"
            icon={RefreshCw}
          />
          <Kpi
            label="Average cost per pull request"
            value={formatUsd(a.avgCostPerPr)}
            icon={CircleDollarSign}
          />
          <Kpi
            label="Typical time from request to pull request"
            value={`${a.medianSpecToPrMin} min`}
            icon={Clock}
          />
          <Kpi
            label="Reviewer edit rate"
            value={formatPercent(a.reviewerEditRate)}
            hint="How often a person changed the result before merging"
            icon={Pencil}
          />
          <Kpi
            label="Security issues that reached review"
            value={String(a.securityFindingsEscapedToReview)}
            hint="Should stay at 0. These slipped past the safety rules."
            icon={ShieldAlert}
            href={`${paths.requests}?view=high_risk`}
          />
        </div>

        <SegmentTabs
          value={tab}
          onValueChange={(next) => setTab(next as MetricTab)}
          items={[
            { value: "quality", label: "Quality" },
            { value: "cost", label: "Cost" },
            { value: "failures", label: "Failures" },
          ]}
        >
          <SegmentPanel value="quality">
            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard title="Share of changes that passed checks">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={metrics.weekly}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="week" tick={{ fontSize: 11 }} label={{ value: "Week", position: "insideBottom", offset: -2, fontSize: 11 }} />
                    <YAxis
                      domain={[0, 1]}
                      tickFormatter={(v) => `${Math.round(v * 100)}%`}
                      tick={{ fontSize: 11 }}
                      label={{ value: "Pass rate", angle: -90, position: "insideLeft", fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(value) =>
                        `${Math.round(Number(value) * 100)}%`
                      }
                    />
                    <Line
                      type="monotone"
                      dataKey="passRate"
                      name="Pass rate"
                      stroke="oklch(0.68 0.14 165)"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="passRateFirstAttempt"
                      name="First attempt"
                      stroke="oklch(0.58 0.18 268)"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="How many repair tries each request needed">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.repairAttemptsDistribution}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="attempts" tick={{ fontSize: 11 }} label={{ value: "Repair tries", position: "insideBottom", offset: -2, fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} label={{ value: "Requests", angle: -90, position: "insideLeft", fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Runs"
                      fill="oklch(0.7 0.12 200)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
          </SegmentPanel>

          <SegmentPanel value="cost">
            <ChartCard title="Average cost per pull request">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.weekly}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="week" tick={{ fontSize: 11 }} label={{ value: "Week", position: "insideBottom", offset: -2, fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} label={{ value: "USD", angle: -90, position: "insideLeft", fontSize: 11 }} />
                  <Tooltip formatter={(value) => formatUsd(Number(value))} />
                  <Bar
                    dataKey="avgCostPerPr"
                    name="Avg cost"
                    fill="oklch(0.55 0.18 268)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </SegmentPanel>

          <SegmentPanel value="failures">
            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard title="Which checks fail most often">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.failuresByCheck} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis type="number" tick={{ fontSize: 11 }} label={{ value: "Failures", position: "insideBottom", offset: -2, fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="check"
                      width={100}
                      tick={{ fontSize: 11 }}
                      label={{ value: "Check", angle: -90, position: "insideLeft", fontSize: 11 }}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Failures"
                      fill="oklch(0.6 0.16 25)"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Why checks failed">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={metrics.failuresByCause}
                      dataKey="count"
                      nameKey="cause"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={2}
                    >
                      {metrics.failuresByCause.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </ChartCard>

              <Card className="lg:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle>Failed checks and causes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <ul className="space-y-1 text-sm">
                    {metrics.failuresByCheck.map((item) => (
                      <li key={item.check}>
                        <Link href={`${paths.requests}?filter=failed`} className="hover:underline">
                          {item.check} · {item.count} failed requests
                        </Link>
                      </li>
                    ))}
                    {metrics.failuresByCause.map((item) => (
                      <li key={item.cause}>
                        <Link href={`${paths.requests}?filter=failed`} className="hover:underline">
                          {item.cause} · {item.count} requests
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle>Safety rules that fired most often</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Rule</TableHead>
                        <TableHead className="text-right">Triggers</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {metrics.mostTriggeredRules.map((r) => (
                        <TableRow key={r.ruleId}>
                          <TableCell>
                            <Link href={`${paths.requests}?filter=failed`} className="font-medium hover:underline">
                              {r.ruleName}
                            </Link>
                            <div className="font-mono text-[11px] text-muted-foreground">
                              {r.ruleId}
                            </div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {r.triggers}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </SegmentPanel>
        </SegmentTabs>
    </PageTemplate>
  );
}
