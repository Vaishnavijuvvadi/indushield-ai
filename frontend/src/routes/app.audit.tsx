import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { DemoBadge, EmptyState, ErrorState, LoadingState, PageHeader, Panel } from "@/components/ids/common";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/app/audit")({
  head: () => ({ meta: [{ title: "Activity log — InduShield AI" }] }),
  component: Audit,
});

function Audit() {
  const log = useQuery({ queryKey: ["audit"], queryFn: api.listAudit });
  const [cat, setCat] = useState("all");
  const rows = (log.data ?? []).filter((r) => cat === "all" || r.category === cat);

  return (
    <>
      <PageHeader title="Activity & audit log" description="Operator and system actions for accountability." actions={<DemoBadge />} />
      <Panel>
        <div className="mb-4">
          <Select value={cat} onValueChange={setCat}>
            <SelectTrigger className="w-48" aria-label="Filter by category"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              <SelectItem value="auth">Authentication</SelectItem>
              <SelectItem value="alert">Alerts</SelectItem>
              <SelectItem value="lab">Analysis lab</SelectItem>
              <SelectItem value="settings">Settings</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {log.isPending ? <LoadingState /> : log.isError ? <ErrorState message="Could not load the audit log." onRetry={() => log.refetch()} /> : rows.length === 0 ? (
          <EmptyState title="No activity in this category" />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead className="hidden sm:table-cell">Target</TableHead>
                  <TableHead className="hidden md:table-cell">IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{fmtDateTime(r.timestamp)}</TableCell>
                    <TableCell className="font-mono text-xs">{r.actor}</TableCell>
                    <TableCell>{r.action}</TableCell>
                    <TableCell className="hidden font-mono text-xs sm:table-cell">{r.target}</TableCell>
                    <TableCell className="hidden font-mono text-xs text-muted-foreground md:table-cell">{r.ip}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Panel>
    </>
  );
}
