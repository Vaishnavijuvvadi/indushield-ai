import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { z } from "zod";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { listRealAlerts } from "@/lib/backend";
import { fmtDateTime } from "@/lib/format";
import { EmptyState, ErrorState, LoadingState, PageHeader, Panel, SeverityBadge, StatusBadge } from "@/components/ids/common";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
  severity: z.enum(["all", "critical", "high", "medium", "low"]).optional().catch("all"),
  status: z.enum(["all", "new", "investigating", "resolved", "false_positive"]).optional().catch("all"),
  page: z.number().int().min(1).optional().catch(1),
});

export const Route = createFileRoute("/app/alerts/")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Security alerts — InduShield AI" }] }),
  component: AlertsPage,
});

const PAGE_SIZE = 10;

function AlertsPage() {
  const s = Route.useSearch();
  const navigate = useNavigate({ from: "/app/alerts/" });
  const query = { search: s.q, severity: s.severity ?? "all", status: s.status ?? "all", page: s.page ?? 1, pageSize: PAGE_SIZE };
  const alerts = useQuery({ queryKey: ["alerts", query], queryFn: () => listRealAlerts(query), placeholderData: keepPreviousData });
  const set = (patch: Partial<z.infer<typeof searchSchema>>) =>
    navigate({ search: (prev) => ({ ...prev, page: 1, ...patch }), replace: true });

  const totalPages = alerts.data ? Math.max(1, Math.ceil(alerts.data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <PageHeader title="Security alerts" description="Search, filter, and triage detections from the Random Forest model." />
      <Panel>
        <div className="mb-4 flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              aria-label="Search alerts"
              placeholder="Search by ID, type, IP, device or protocol"
              className="pl-9"
              defaultValue={s.q ?? ""}
              onChange={(e) => set({ q: e.target.value || undefined })}
            />
          </div>
          <Select value={query.severity} onValueChange={(v) => set({ severity: v as typeof query.severity })}>
            <SelectTrigger className="md:w-40" aria-label="Filter by severity"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All severities</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
          <Select value={query.status} onValueChange={(v) => set({ status: v as typeof query.status })}>
            <SelectTrigger className="md:w-44" aria-label="Filter by status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="new">New</SelectItem>
              <SelectItem value="investigating">Investigating</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
              <SelectItem value="false_positive">False positive</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {alerts.isPending ? (
          <LoadingState label="Loading alerts…" />
        ) : alerts.isError ? (
          <ErrorState message={(alerts.error as Error).message} onRetry={() => alerts.refetch()} />
        ) : alerts.data.items.length === 0 ? (
          <EmptyState
            title="No alerts match these filters"
            description="Upload a CSV in the Traffic analysis lab to create alerts, or clear the filters."
            action={<Button variant="outline" size="sm" onClick={() => navigate({ search: {} })}>Clear filters</Button>}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Alert</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead className="hidden md:table-cell">Source → Device</TableHead>
                    <TableHead className="hidden sm:table-cell">Score</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {alerts.data.items.map((a) => (
                    <TableRow key={a.id} className="cursor-pointer" onClick={() => navigate({ to: "/app/alerts/$alertId", params: { alertId: a.id } })}>
                      <TableCell>
                        <Link to="/app/alerts/$alertId" params={{ alertId: a.id }} className="font-medium text-foreground hover:text-primary" onClick={(e) => e.stopPropagation()}>
                          {a.title}
                        </Link>
                        <p className="font-mono text-xs text-muted-foreground">{a.id} · {a.protocol}</p>
                      </TableCell>
                      <TableCell><SeverityBadge severity={a.severity} /></TableCell>
                      <TableCell className="hidden font-mono text-xs text-muted-foreground md:table-cell">{a.sourceIp} → {a.deviceName}</TableCell>
                      <TableCell className="hidden font-mono text-sm sm:table-cell">{a.score.toFixed(2)}</TableCell>
                      <TableCell><StatusBadge status={a.status} /></TableCell>
                      <TableCell className="whitespace-nowrap text-right text-xs text-muted-foreground">{fmtDateTime(a.timestamp)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
              <span>{alerts.data.total} alerts · page {query.page} of {totalPages}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={query.page <= 1} onClick={() => set({ page: query.page - 1 })} aria-label="Previous page">
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="sm" disabled={query.page >= totalPages} onClick={() => set({ page: query.page + 1 })} aria-label="Next page">
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Panel>
    </>
  );
}