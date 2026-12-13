import { describe, expect, it } from "vitest";
import { buildDashboardView } from "@/lib/api";
import type { Alert, Device } from "@/lib/types";

const now = Date.parse("2026-10-24T12:00:00Z");
const dev = (id: string, name: string): Device => ({ id, name, type: "PLC", model: "", ip: "", zone: "", status: "online", risk: "low", lastSeen: "", openAlerts: 0 });
const al = (id: string, deviceName: string, hoursAgo: number, severity: Alert["severity"]): Alert => ({
  id, title: "t", severity, status: "new", timestamp: new Date(now - hoursAgo * 3_600_000).toISOString(),
  sourceIp: "", destIp: "", deviceName, protocol: "", detectionMethod: "", score: 0.9, reason: "", features: [], timeline: [],
});
const src = { devices: [dev("d1", "A"), dev("d2", "B")], audit: [], alerts: [al("1", "A", 1, "critical"), al("2", "B", 2, "low"), al("3", "A", 48, "critical")] };

describe("buildDashboardView", () => {
  it("24h range excludes older alerts", () => {
    const v = buildDashboardView(src, { range: "24h", severity: "all", status: "all", deviceId: "all" }, now);
    expect(v.suspiciousEvents).toBe(2);
    expect(v.criticalAlerts).toBe(1);
  });
  it("device filter limits alerts and devices", () => {
    const v = buildDashboardView(src, { range: "7d", severity: "all", status: "all", deviceId: "d1" }, now);
    expect(v.monitoredDevices).toBe(1);
    expect(v.suspiciousEvents).toBe(2);
  });
});
