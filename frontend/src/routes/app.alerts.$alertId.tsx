import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { getRealAlert, updateRealAlertStatus } from "@/lib/backend";
import { fmtDateTime } from "@/lib/format";
import type { AlertStatus } from "@/lib/types";
import { EmptyState, ErrorState, LoadingState, PageHeader, Panel, SeverityBadge, StatusBadge, statusLabels } from "@/components/ids/common";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/app/alerts/$alertId")({
  head: ({ params }) => ({ meta: [{ title: `Alert ${params.alertId} — InduShield AI` }] }),
  component: AlertDetail,
});

const steps = [
  "Confirm whether the source host is an expected asset in the inventory.",
  "Review the flagged flow window and compare against the device's normal schedule.",
  "Check recent configuration or firmware changes on the target device.",
  "Coordinate with OT engineering before isolating any production device.",
  "Record findings and update the alert status to keep the audit trail complete.",
];

function AlertDetail() {
  const { alertId } = Route.useParams();
  const qc = useQueryClient();
  const alert = useQuery({ queryKey: ["alert", alertId], queryFn: () => getRealAlert(alertId) });
  const update = useMutation({
    mutationFn: (status: AlertStatus) => updateRealAlertStatus(alertId, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["alert", alertId] });
      qc.invalidateQueries({ queryKey: ["alerts"] });
      toast.success("Alert status updated");
    },
    onError: () => toast.error("Could not update status"),
  });

  const back = (
    <Link to="/app/alerts" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" /> Back to alerts
    </Link>
  );

  if (alert.isPending) return <>{back}<LoadingState label="Loading alert…" /></>;
  if (alert.isError) return <>{back}<ErrorState message={(alert.error as Error).message} onRetry={() => alert.refetch()} /></>;
  if (!alert.data) return <>{back}<EmptyState title="Alert not found" description={`No alert with ID ${alertId}.`} /></>;
  const a = alert.data;

  return (
    <>
      {back}
      <PageHeader
        title={a.title}
        description={`${a.id} · detected ${fmtDateTime(a.timestamp)}`}
        actions={
          <Select value={a.status} onValueChange={(v) => update.mutate(v as AlertStatus)} disabled={update.isPending}>
            <SelectTrigger className="w-44" aria-label="Change status"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(statusLabels) as AlertStatus[]).map((s) => (
                <SelectItem key={s} value={s}>{statusLabels[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Severity", <SeverityBadge key="s" severity={a.severity} />],
          ["Status", <StatusBadge key="t" status={a.status} />],
          ["Model score (not a probability)", <span key="sc" className="font-mono text-xl text-foreground">{a.score.toFixed(2)}</span>],
          ["Protocol", <span key="p" className="text-foreground">{a.protocol}</span>],
        ].map(([l, v]) => (
          <div key={l as string} className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{l}</p>
            <div className="mt-2">{v}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Reason for detection">
            <p className="text-sm text-foreground">{a.reason}</p>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-muted-foreground">Detection method</dt><dd className="text-foreground">{a.detectionMethod}</dd></div>
              <div><dt className="text-muted-foreground">Source → Destination</dt><dd className="font-mono text-foreground">{a.sourceIp} → {a.destIp}</dd></div>
              <div><dt className="text-muted-foreground">Source host</dt><dd className="text-foreground">{a.deviceName}</dd></div>
              <div><dt className="text-muted-foreground">Prediction threshold</dt><dd className="font-mono text-foreground">0.50 (model default)</dd></div>
            </dl>
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>Score</span><span>{Math.round(a.score * 100)}%</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${a.score * 100}%` }} />
              </div>
            </div>
          </Panel>
          <Panel title="Supporting traffic features">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr><th className="pb-2 font-medium">Feature</th><th className="pb-2 font-medium">Observed</th><th className="pb-2 font-medium">Baseline range</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {a.features.map((f) => (
                    <tr key={f.name}>
                      <td className="py-2 text-foreground">{f.name}</td>
                      <td className="py-2 font-mono text-high">{f.value}</td>
                      <td className="py-2 font-mono text-muted-foreground">{f.baseline}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Timeline">
            <ol className="relative space-y-4 border-l border-border pl-4">
              {a.timeline.map((t) => (
                <li key={t.time + t.event}>
                  <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-primary" aria-hidden />
                  <p className="text-xs text-muted-foreground">{fmtDateTime(t.time)}</p>
                  <p className="text-sm text-foreground">{t.event}</p>
                </li>
              ))}
            </ol>
          </Panel>
          <Panel title="Recommended investigation steps">
            <ol className="list-decimal space-y-2 pl-4 text-sm text-foreground">
              {steps.map((s) => <li key={s}>{s}</li>)}
            </ol>
            <Button variant="outline" size="sm" className="mt-4 w-full" onClick={() => update.mutate("investigating")} disabled={a.status === "investigating"}>
              Start investigation
            </Button>
          </Panel>
        </div>
      </div>
    </>
  );
}