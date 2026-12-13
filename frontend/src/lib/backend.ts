import { buildDashboardView } from "./api";
import type { Alert, AlertQuery, AlertStatus, DashboardFilters, DashboardView, Device, Paginated } from "./types";

const BACKEND_URL = (
  (import.meta.env["VITE_BACKEND_URL"] as string | undefined) ?? "http://127.0.0.1:8000"
).replace(/\/$/, "");

async function readError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    const d = body?.detail;
    if (typeof d === "string") return d;
    if (d?.error) return d.missing ? `${d.error}: ${d.missing.join(", ")}` : String(d.error);
  } catch {
    // ignore
  }
  return `Request failed (${res.status})`;
}

async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}${path}`, init);
  } catch {
    throw new Error("Cannot reach the backend. Make sure the uvicorn terminal is still running.");
  }
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<T>;
}

export interface FlaggedRow {
  row: number;
  prediction: number;
  attack_score?: number;
  ts?: number | string;
  src_ip?: string;
  dst_ip?: string;
  proto?: string;
  dst_port?: number | string;
}

export interface RealCsvResult {
  fileName: string;
  rows_analyzed: number;
  predicted_attacks: number;
  predicted_normal: number;
  note: string;
  flagged_preview: FlaggedRow[];
}

export async function analyzeCsvReal(file: File): Promise<RealCsvResult> {
  const fd = new FormData();
  fd.append("file", file);
  const data = await getJson<Omit<RealCsvResult, "fileName">>("/api/analyze/csv", { method: "POST", body: fd });
  return { fileName: file.name, ...data };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function getRealMetrics(): Promise<any> {
  return getJson("/api/model/metrics");
}

export function listRealAlerts(q: AlertQuery): Promise<Paginated<Alert>> {
  const p = new URLSearchParams();
  if (q.search) p.set("search", q.search);
  p.set("severity", q.severity ?? "all");
  p.set("status", q.status ?? "all");
  p.set("page", String(q.page ?? 1));
  p.set("pageSize", String(q.pageSize ?? 10));
  return getJson(`/api/alerts?${p}`);
}

export async function getRealAlert(id: string): Promise<Alert | null> {
  try {
    return await getJson<Alert>(`/api/alerts/${encodeURIComponent(id)}`);
  } catch (e) {
    if ((e as Error).message.includes("not found")) return null;
    throw e;
  }
}

export async function updateRealAlertStatus(id: string, status: AlertStatus): Promise<void> {
  await getJson(`/api/alerts/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
}

function devicesFromAlerts(alerts: Alert[]): Device[] {
  const ips = Array.from(new Set(alerts.map((a) => a.deviceName)));
  return ips.map((ip): Device => {
    const mine = alerts.filter((a) => a.deviceName === ip);
    const open = mine.filter((a) => a.status === "new" || a.status === "investigating").length;
    const critical = mine.some((a) => a.severity === "critical" && a.status === "new");
    return {
      id: ip,
      name: ip,
      type: "Source host (seen in alerts)",
      model: "—",
      ip,
      zone: "—",
      status: critical ? "warning" : "online",
      risk: critical ? "high" : open > 0 ? "medium" : "low",
      lastSeen: mine[0]?.timestamp ?? "",
      openAlerts: open,
    };
  });
}

export async function listRealDevices(): Promise<Device[]> {
  return devicesFromAlerts(await getJson<Alert[]>("/api/alerts/all"));
}

export async function getRealDashboard(f: DashboardFilters): Promise<DashboardView> {
  const alerts = await getJson<Alert[]>("/api/alerts/all");
  const devices = devicesFromAlerts(alerts);
  const v = buildDashboardView({ alerts, devices, audit: [] }, f);
  const flows = (alerts as unknown as { flowCount?: number }[]).reduce((s, a) => s + (a.flowCount ?? 0), 0);
  return { ...v, flowsAnalyzed: flows, series: v.series.map((s) => ({ ...s, trafficMb: 0 })) };
}