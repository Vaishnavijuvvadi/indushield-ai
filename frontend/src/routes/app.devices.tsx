import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DemoBadge, EmptyState, ErrorState, LoadingState, PageHeader, Panel } from "@/components/ids/common";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/app/devices")({
  head: () => ({ meta: [{ title: "Device inventory — InduShield AI" }] }),
  component: Devices,
});

const statusCls = { online: "text-low", warning: "text-high", offline: "text-muted-foreground" };
const riskCls = { high: "bg-critical/15 text-critical", medium: "bg-medium/15 text-medium", low: "bg-low/15 text-low" };

function Devices() {
  const devices = useQuery({ queryKey: ["devices"], queryFn: api.listDevices });
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const s = q.toLowerCase();
    return (devices.data ?? []).filter((d) => [d.name, d.type, d.ip, d.zone, d.model].some((v) => v.toLowerCase().includes(s)));
  }, [devices.data, q]);

  return (
    <>
      <PageHeader title="Industrial device inventory" description="Assets observed on the monitored network." actions={<DemoBadge />} />
      <Panel>
        <div className="relative mb-4 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input aria-label="Search devices" placeholder="Search name, type, IP or zone" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {devices.isPending ? (
          <LoadingState label="Loading devices…" />
        ) : devices.isError ? (
          <ErrorState message="Could not load devices." onRetry={() => devices.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No devices found" description="Adjust your search to see more assets." />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Device</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="hidden md:table-cell">IP address</TableHead>
                  <TableHead className="hidden lg:table-cell">Zone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Risk</TableHead>
                  <TableHead className="hidden sm:table-cell text-right">Open alerts</TableHead>
                  <TableHead className="hidden lg:table-cell text-right">Last seen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>
                      <p className="font-medium text-foreground">{d.name}</p>
                      <p className="text-xs text-muted-foreground">{d.model}</p>
                    </TableCell>
                    <TableCell>{d.type}</TableCell>
                    <TableCell className="hidden font-mono text-xs md:table-cell">{d.ip}</TableCell>
                    <TableCell className="hidden lg:table-cell">{d.zone}</TableCell>
                    <TableCell>
                      <span className={cn("inline-flex items-center gap-1.5 text-sm capitalize", statusCls[d.status])}>
                        <span className="h-2 w-2 rounded-full bg-current" aria-hidden />{d.status}
                      </span>
                    </TableCell>
                    <TableCell><span className={cn("rounded-md px-2 py-0.5 text-xs font-medium capitalize", riskCls[d.risk])}>{d.risk}</span></TableCell>
                    <TableCell className="hidden text-right font-mono sm:table-cell">{d.openAlerts}</TableCell>
                    <TableCell className="hidden text-right text-xs text-muted-foreground lg:table-cell">{fmtDateTime(d.lastSeen)}</TableCell>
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
