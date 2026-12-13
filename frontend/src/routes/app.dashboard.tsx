import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Activity, AlertOctagon, AlertTriangle, Cpu } from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from "recharts";
import { getRealDashboard } from "@/lib/backend";
import { fmtDateTime, fmtNumber } from "@/lib/format";
import type { DashboardFilters } from "@/lib/types";
import { EmptyState, ErrorState, LoadingState, PageHeader, Panel, SeverityBadge, StatCard, StatusBadge } from "@/components/ids/common";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/app/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — InduShield AI" }] }),
  component: Dashboard,
});

const sevColor: Record<string, string> = { critical: "var(--critical)", high: "var(--high)", medium: "var(--medium)", low: "var(--low)" };
const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--foreground)" };

function Dashboard() {
  const [f, setF] = useState<DashboardFilters>({ range: "30d", severity: "all", status: "all", deviceId: "all" });
  const view = useQuery({
    queryKey: ["dashboard-view", f],
    queryFn: () => getRealDashboard(f),
    placeholderData: keepPreviousData,
  });
  const d = view.data;

  return (
    <>
      <PageHeader
        title="Security operations overview"
        description="Alerts created by the Random Forest model from uploaded CSV files. Upload data in the Traffic analysis lab to create alerts."
      />

      <section aria-label="Filters" className="mb-6 grid grid-cols-2 gap-3 rounded-xl border border-border bg-card p-4 lg:grid-cols-3">
        {([
          ["Time range", "range", [["24h", "Last 24 hours"], ["7d", "Last 7 days"], ["30d", "Last 30 days"]]],
          ["Severity", "severity", [["all", "All severities"], ["critical", "Critical"], ["high", "High"], ["medium", "Medium"], ["low", "Low"]]],
          ["Alert status", "status", [["all", "All statuses"], ["new", "New"], ["investigating", "Investigating"], ["resolved", "Resolved"], ["false_positive", "False positive"]]],
        ] as [string, keyof DashboardFilters, [string, string][]][]).map(([label, key, options]) => (
          <label key={key} className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
            {label}
            <Select value={f[key]} onValueChange={(v) => setF((p) => ({ ...p, [key]: v }))}>
              <SelectTrigger className="h-9 w-full bg-background" aria-label={label}><SelectValue /></SelectTrigger>
              <SelectContent>
                {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </label>
        ))}
      </section>

      {view.isPending ? (
        <LoadingState label="Loading alerts…" />
      ) : view.isError || !d ? (
        <ErrorState message={(view.error as Error)?.message ?? "Could not load the dashboard."} onRetry={() => view.refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Flagged flows (from uploads)" value={fmtNumber(d.flowsAnalyzed)} hint="Real, from uploaded CSVs" icon={<Activity className="h-4 w-4" />} />
            <StatCard label="Source hosts with alerts" value={d.monitoredDevices} hint="Derived from alerts, not an inventory" icon={<Cpu className="h-4 w-4" />} tone="ok" />
            <StatCard label="Alerts" value={d.suspiciousEvents} hint="Created by the Random Forest model" icon={<AlertTriangle className="h-4 w-4" />} tone="warn" />
            <StatCard label="Critical alerts" value={d.criticalAlerts} hint="Needs review, not a confirmed attack" icon={<AlertOctagon className="h-4 w-4" />} tone="danger" />
          </div>

          <div className="mt-6">
            <Panel title="Alert severity" className="min-w-0">
              <div className="h-72">
                <ResponsiveContainer>
                  <BarChart data={d.severity} layout="vertical" margin={{ left: 10, right: 30, bottom: 15 }}>
                    <XAxis type="number" allowDecimals={false} stroke="var(--muted-foreground)" fontSize={11} />
                    <YAxis type="category" dataKey="severity" stroke="var(--muted-foreground)" fontSize={12} width={64} tickFormatter={(v: string) => v[0]!.toUpperCase() + v.slice(1)} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)" }} />
                    <Bar dataKey="count" name="Alerts" radius={[0, 4, 4, 0]}>
                      {d.severity.map((s) => <Cell key={s.severity} fill={sevColor[s.severity]} />)}
                      <LabelList dataKey="count" position="right" fill="var(--foreground)" fontSize={12} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          <Panel title="Recent alerts" className="mt-6 min-w-0" action={<Link to="/app/alerts" className="text-sm text-primary hover:underline">View all</Link>}>
            {d.recentAlerts.length === 0 ? (
              <EmptyState title="No alerts yet" description="Upload a CSV in the Traffic analysis lab to create alerts." />
            ) : (
              <div className="-mx-5 overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="px-5 py-2 font-medium">Timestamp</th>
                      <th className="px-3 py-2 font-medium">Source host</th>
                      <th className="px-3 py-2 font-medium">Activity</th>
                      <th className="px-3 py-2 font-medium">Method</th>
                      <th className="px-3 py-2 font-medium">Model score</th>
                      <th className="px-3 py-2 font-medium">Severity</th>
                      <th className="px-5 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {d.recentAlerts.map((a) => (
                      <tr key={a.id} className="hover:bg-muted/40">
                        <td className="whitespace-nowrap px-5 py-3 text-xs text-muted-foreground">{fmtDateTime(a.timestamp)}</td>
                        <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-foreground">{a.deviceName}</td>
                        <td className="max-w-[240px] px-3 py-3">
                          <Link to="/app/alerts/$alertId" params={{ alertId: a.id }} className="block truncate font-medium text-foreground hover:text-primary">{a.title}</Link>
                          <span className="font-mono text-xs text-muted-foreground">{a.id}</span>
                        </td>
                        <td className="px-3 py-3 text-xs text-muted-foreground">{a.detectionMethod}</td>
                        <td className="px-3 py-3 font-mono text-xs text-foreground">{a.score.toFixed(2)}</td>
                        <td className="px-3 py-3"><SeverityBadge severity={a.severity} /></td>
                        <td className="px-5 py-3"><StatusBadge status={a.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </>
  );
}