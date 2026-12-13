import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { getSession } from "@/lib/auth";
import { isDemoMode } from "@/lib/api";
import { PageHeader, Panel } from "@/components/ids/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";

export const Route = createFileRoute("/app/settings")({
  head: () => ({ meta: [{ title: "Settings — InduShield AI" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const user = getSession();
  const [threshold, setThreshold] = useState([0.5]);
  const [notif, setNotif] = useState({ critical: true, high: true, digest: false });

  const save = (e: FormEvent) => {
    e.preventDefault();
    toast.success(isDemoMode ? "Settings saved for this demo session" : "Settings saved");
  };

  return (
    <>
      <PageHeader title="Settings" description="Profile, notifications, and detection preferences." />
      <form onSubmit={save} className="grid gap-6 lg:grid-cols-2">
        <Panel title="Profile">
          <div className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="s-name">Name</Label><Input id="s-name" defaultValue={user?.name} maxLength={100} /></div>
            <div className="space-y-1.5"><Label htmlFor="s-email">Email</Label><Input id="s-email" type="email" defaultValue={user?.email} disabled /></div>
            <div className="space-y-1.5"><Label htmlFor="s-role">Role</Label><Input id="s-role" defaultValue={user?.role} disabled /></div>
          </div>
        </Panel>
        <Panel title="Notifications">
          <div className="space-y-4">
            {([
              ["critical", "Critical alerts", "Notify immediately on critical detections"],
              ["high", "High-severity alerts", "Notify on high-severity detections"],
              ["digest", "Daily digest", "Summary email each morning"],
            ] as const).map(([k, l, d]) => (
              <div key={k} className="flex items-center justify-between gap-4">
                <div>
                  <Label htmlFor={`n-${k}`}>{l}</Label>
                  <p className="text-xs text-muted-foreground">{d}</p>
                </div>
                <Switch id={`n-${k}`} checked={notif[k]} onCheckedChange={(v) => setNotif((p) => ({ ...p, [k]: v }))} />
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Detection preferences" className="lg:col-span-2">
          <Label htmlFor="thr">Alert score threshold: <span className="font-mono text-primary">{(threshold[0] ?? 0.5).toFixed(2)}</span></Label>
          <p className="mb-4 text-xs text-muted-foreground">Display preference only. Model thresholds are configured on the detection backend.</p>
          <Slider id="thr" min={0.3} max={0.95} step={0.05} value={threshold} onValueChange={setThreshold} className="max-w-md" aria-label="Alert score threshold" />
          <div className="mt-6 space-y-1.5">
            <Label>Backend API</Label>
            <p className="text-sm text-muted-foreground">
              {isDemoMode ? "Not connected — showing simulated demo data. Set VITE_API_BASE_URL to the FastAPI service URL." : "Connected to the detection backend."}
            </p>
          </div>
        </Panel>
        <div className="lg:col-span-2"><Button type="submit">Save settings</Button></div>
      </form>
    </>
  );
}
