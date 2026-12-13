/**
 * API access layer. Every page reads data through these functions.
 * When VITE_API_BASE_URL is set, requests go to the Python FastAPI backend;
 * otherwise simulated demo data is returned. ML inference never runs in the browser.
 */
import {
  DEMO_FLOWS_PER_HOUR,
  demoAlerts,
  demoAudit,
  demoDevices,
  demoModelMetrics,
  demoSummary,
  demoTrafficVolume,
  generateDemoAlert,
} from "./demo-data";
import type {
  Alert,
  AlertQuery,
  AlertStatus,
  AuditEntry,
  CsvAnalysisResult,
  DashboardFilters,
  DashboardSummary,
  DashboardView,
  Severity,
  Device,
  ModelMetrics,
  Paginated,
} from "./types";

const API_BASE = import.meta.env["VITE_API_BASE_URL"] as string | undefined;
export const isDemoMode = !API_BASE;

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}

export function filterAlerts(alerts: Alert[], q: AlertQuery): Paginated<Alert> {
  const page = q.page ?? 1;
  const pageSize = q.pageSize ?? 10;
  const s = q.search?.trim().toLowerCase();
  const filtered = alerts.filter(
    (a) =>
      (!q.severity || q.severity === "all" || a.severity === q.severity) &&
      (!q.status || q.status === "all" || a.status === q.status) &&
      (!s ||
        [a.id, a.title, a.sourceIp, a.destIp, a.deviceName, a.protocol].some((v) =>
          v.toLowerCase().includes(s),
        )),
  );
  return {
    items: filtered.slice((page - 1) * pageSize, page * pageSize),
    total: filtered.length,
    page,
    pageSize,
  };
}

const RANGE: Record<DashboardFilters["range"], { ms: number; buckets: number }> = {
  "24h": { ms: 86_400_000, buckets: 24 },
  "7d": { ms: 7 * 86_400_000, buckets: 7 },
  "30d": { ms: 30 * 86_400_000, buckets: 30 },
};

/** Builds all dashboard metrics from raw records. Pure, so it can be tested and mirrored by the backend. */
export function buildDashboardView(
  src: { alerts: Alert[]; devices: Device[]; audit: AuditEntry[] },
  f: DashboardFilters,
  now = Date.now(),
): DashboardView {
  const { ms, buckets } = RANGE[f.range];
  const start = now - ms;
  const bucketMs = ms / buckets;
  const devices = f.deviceId === "all" ? src.devices : src.devices.filter((d) => d.id === f.deviceId);
  const names = new Set(devices.map((d) => d.name));
  const alerts = src.alerts.filter((a) => {
    const t = new Date(a.timestamp).getTime();
    return (
      t >= start && t <= now &&
      names.has(a.deviceName) &&
      (f.severity === "all" || a.severity === f.severity) &&
      (f.status === "all" || a.status === f.status)
    );
  });
  const series = Array.from({ length: buckets }, (_, i) => {
    const b0 = start + i * bucketMs;
    const d = new Date(b0 + bucketMs);
    const label = f.range === "24h"
      ? `${String(d.getHours()).padStart(2, "0")}:00`
      : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const share = devices.length / Math.max(1, src.devices.length);
    return {
      label,
      trafficMb: Math.round(demoTrafficVolume(b0, bucketMs) * share),
      events: alerts.filter((a) => { const t = new Date(a.timestamp).getTime(); return t >= b0 && t < b0 + bucketMs; }).length,
    };
  });
  const share = devices.length / Math.max(1, src.devices.length);
  return {
    flowsAnalyzed: Math.round(DEMO_FLOWS_PER_HOUR * (ms / 3_600_000) * share),
    monitoredDevices: devices.length,
    onlineDevices: devices.filter((d) => d.status === "online").length,
    suspiciousEvents: alerts.length,
    criticalAlerts: alerts.filter((a) => a.severity === "critical").length,
    severity: (["critical", "high", "medium", "low"] as Severity[]).map((s) => ({ severity: s, count: alerts.filter((a) => a.severity === s).length })),
    series,
    recentAlerts: alerts.slice(0, 8),
    devices,
    activity: src.audit.slice(0, 8),
  };
}

export const api = {
  async getDashboardView(f: DashboardFilters): Promise<DashboardView> {
    if (API_BASE) return http(`/dashboard/view?${new URLSearchParams(f as unknown as Record<string, string>)}`);
    await delay(250);
    return buildDashboardView({ alerts: demoAlerts, devices: demoDevices, audit: demoAudit }, f);
  },
  async countNewAlerts(): Promise<number> {
    if (API_BASE) return (await http<{ count: number }>("/alerts/new-count")).count;
    return demoAlerts.filter((a) => a.status === "new").length;
  },
  /** Demo only: generates a simulated event. With a backend, the server pushes real events instead. */
  async simulateEvent(): Promise<Alert> {
    if (API_BASE) throw new Error("Simulated events are only available in demo mode.");
    await delay(150);
    return generateDemoAlert();
  },
  async getDashboard(): Promise<DashboardSummary> {
    if (API_BASE) return http("/dashboard/summary");
    await delay();
    return demoSummary;
  },
  async listAlerts(q: AlertQuery): Promise<Paginated<Alert>> {
    if (API_BASE) {
      const p = new URLSearchParams(
        Object.entries(q).filter(([, v]) => v != null && v !== "") as [string, string][],
      );
      return http(`/alerts?${p}`);
    }
    await delay(250);
    return filterAlerts(demoAlerts, q);
  },
  async recentAlerts(limit = 6): Promise<Alert[]> {
    if (API_BASE) return http(`/alerts/recent?limit=${limit}`);
    await delay();
    return demoAlerts.slice(0, limit);
  },
  async getAlert(id: string): Promise<Alert | null> {
    if (API_BASE) return http(`/alerts/${encodeURIComponent(id)}`);
    await delay(250);
    return demoAlerts.find((a) => a.id === id) ?? null;
  },
  async updateAlertStatus(id: string, status: AlertStatus): Promise<void> {
    if (API_BASE) {
      await http(`/alerts/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ status }) });
      return;
    }
    await delay(200);
    const a = demoAlerts.find((x) => x.id === id);
    if (a) a.status = status;
  },
  async listDevices(): Promise<Device[]> {
    if (API_BASE) return http("/devices");
    await delay();
    return demoDevices;
  },
  async getModelMetrics(): Promise<ModelMetrics> {
    if (API_BASE) return http("/model/metrics");
    await delay();
    return demoModelMetrics;
  },
  async listAudit(): Promise<AuditEntry[]> {
    if (API_BASE) return http("/audit");
    await delay();
    return demoAudit;
  },
  /** Uploads CSV to the backend for ML analysis. In demo mode, only parses columns locally. */
  async analyzeCsv(file: File): Promise<CsvAnalysisResult> {
    if (API_BASE) {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${API_BASE}/analysis/csv`, { method: "POST", body: fd });
      if (!res.ok) throw new Error(`Upload failed (${res.status})`);
      return res.json();
    }
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) throw new Error("The CSV needs a header row and at least one data row.");
    const columns = (lines[0] ?? "").split(",").map((c) => c.trim());
    const preview = lines.slice(1, 11).map((l) => {
      const cells = l.split(",");
      return Object.fromEntries(columns.map((c, i) => [c, (cells[i] ?? "").trim()]));
    });
    await delay(500);
    return { fileName: file.name, rows: lines.length - 1, columns, preview, predictions: null };
  },
};
