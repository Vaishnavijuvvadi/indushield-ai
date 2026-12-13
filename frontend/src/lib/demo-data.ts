/**
 * SIMULATED DEMO DATA — for UI development only.
 * Nothing here represents live traffic, real attacks, real devices, or actual
 * model predictions. Replace via src/lib/api.ts when the FastAPI backend is ready.
 */
import type {
  Alert,
  AuditEntry,
  Device,
  ModelMetrics,
  Severity,
  AlertStatus,
  DashboardSummary,
} from "./types";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}
const rnd = seeded(42);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)] as T;

const ATTACKS = [
  { type: "Modbus function code abuse", method: "Supervised classifier (Random Forest)", proto: "Modbus/TCP" },
  { type: "Port scan / reconnaissance", method: "Anomaly detection (Isolation Forest)", proto: "TCP" },
  { type: "DNP3 unsolicited response flood", method: "Supervised classifier (XGBoost)", proto: "DNP3" },
  { type: "Unusual MQTT publish rate", method: "Anomaly detection (Autoencoder)", proto: "MQTT" },
  { type: "Unauthorized write to PLC register", method: "Hybrid (rules + classifier)", proto: "Modbus/TCP" },
  { type: "Possible DoS (SYN burst)", method: "Anomaly detection (Isolation Forest)", proto: "TCP" },
  { type: "Suspicious OPC UA session", method: "Supervised classifier (Random Forest)", proto: "OPC UA" },
] as const;

const SEVERITIES: Severity[] = ["critical", "high", "high", "medium", "medium", "medium", "low", "low"];
const STATUSES: AlertStatus[] = ["new", "new", "investigating", "resolved", "false_positive"];

const deviceRows: [string, string, string, string, string][] = [
  ["PLC-LINE-01", "PLC", "Siemens S7-1500", "10.20.1.11", "Assembly Line A"],
  ["PLC-LINE-02", "PLC", "Allen-Bradley ControlLogix", "10.20.1.12", "Assembly Line B"],
  ["HMI-CTRL-01", "HMI", "Schneider Magelis", "10.20.2.21", "Control Room"],
  ["RTU-SUB-03", "RTU", "SEL-3530", "10.20.3.31", "Substation 3"],
  ["SENSOR-TMP-14", "Sensor", "Generic MQTT temp sensor", "10.20.4.114", "Boiler Hall"],
  ["SENSOR-PRS-07", "Sensor", "Generic pressure transmitter", "10.20.4.107", "Pipeline North"],
  ["GW-EDGE-01", "Gateway", "Edge IIoT gateway", "10.20.0.2", "DMZ"],
  ["SCADA-SRV-01", "Server", "SCADA historian", "10.20.0.10", "Data Center"],
  ["ENG-WS-04", "Workstation", "Engineering workstation", "10.20.5.44", "Engineering"],
  ["VFD-PUMP-02", "Drive", "ABB ACS880", "10.20.1.52", "Pump Station"],
  ["CAM-GATE-01", "Camera", "IP camera", "10.20.6.61", "Main Gate"],
  ["SENSOR-VIB-22", "Sensor", "Vibration sensor", "10.20.4.122", "Turbine Hall"],
];
export const demoDevices: Device[] = deviceRows.map(([name, type, model, ip, zone], i) => ({
  id: `dev-${i + 1}`,
  name,
  type,
  model,
  ip,
  zone,
  status: i === 4 || i === 10 ? "warning" : i === 9 ? "offline" : "online",
  risk: i === 4 ? "high" : i === 1 || i === 10 ? "medium" : "low",
  lastSeen: new Date(Date.now() - Math.floor(rnd() * 3600_000)).toISOString(),
  openAlerts: Math.floor(rnd() * 4),
}));

const now = Date.now();
export const demoAlerts: Alert[] = Array.from({ length: 64 }, (_, i) => {
  const a = pick(ATTACKS);
  const sev = pick(SEVERITIES);
  const dev = pick(demoDevices);
  const ts = new Date(now - i * 47 * 60_000 - Math.floor(rnd() * 600_000));
  const score = Math.round((0.55 + rnd() * 0.44) * 100) / 100;
  return {
    id: `ALT-${(2400 - i).toString()}`,
    title: a.type,
    severity: sev,
    status: i < 6 ? "new" : pick(STATUSES),
    timestamp: ts.toISOString(),
    sourceIp: `10.20.${Math.floor(rnd() * 7)}.${Math.floor(rnd() * 200) + 2}`,
    destIp: dev.ip,
    deviceName: dev.name,
    protocol: a.proto,
    detectionMethod: a.method,
    score,
    reason: `Simulated: traffic pattern deviates from the learned baseline for ${dev.name} (${a.proto}). Feature values exceed normal ranges observed in the demo training window.`,
    features: [
      { name: "Packets / sec", value: `${Math.round(200 + rnd() * 1800)}`, baseline: "40 – 180" },
      { name: "Avg packet size (bytes)", value: `${Math.round(60 + rnd() * 900)}`, baseline: "64 – 260" },
      { name: "Unique dest. ports", value: `${Math.round(1 + rnd() * 120)}`, baseline: "1 – 4" },
      { name: "Flow duration (s)", value: (rnd() * 30).toFixed(2), baseline: "0.5 – 6.0" },
      { name: "Write-request ratio", value: (rnd()).toFixed(2), baseline: "0.00 – 0.08" },
    ],
    timeline: [
      { time: new Date(ts.getTime() - 180_000).toISOString(), event: "Flow window opened by sensor collector" },
      { time: new Date(ts.getTime() - 60_000).toISOString(), event: "Feature vector extracted" },
      { time: ts.toISOString(), event: `Scored by ${a.method} — ${score}` },
      { time: new Date(ts.getTime() + 15_000).toISOString(), event: "Alert raised and queued for review" },
    ],
  };
});

export const demoSummary: DashboardSummary = {
  networkStatus: "elevated",
  trafficProcessedGb: 482.6,
  flowsAnalyzed: 1_284_330,
  monitoredDevices: demoDevices.length,
  onlineDevices: demoDevices.filter((d) => d.status === "online").length,
  suspiciousEvents24h: demoAlerts.filter((a) => now - new Date(a.timestamp).getTime() < 86_400_000).length,
  severity: (["critical", "high", "medium", "low"] as Severity[]).map((s) => ({
    severity: s,
    count: demoAlerts.filter((a) => a.severity === s).length,
  })),
  trafficSeries: Array.from({ length: 24 }, (_, h) => ({
    hour: `${String(h).padStart(2, "0")}:00`,
    normal: Math.round(900 + Math.sin(h / 3) * 300 + rnd() * 200),
    suspicious: Math.round(rnd() * 40 + (h === 14 || h === 15 ? 120 : 0)),
  })),
};

export const demoModelMetrics: ModelMetrics = {
  modelName: "Demo ensemble (RF + Isolation Forest)",
  version: "v0.3.1-demo",
  dataset: "Simulated IIoT benchmark split",
  evaluatedAt: "2026-10-20T09:00:00Z",
  precision: 0.946,
  recall: 0.918,
  f1: 0.932,
  accuracy: 0.961,
  falsePositiveRate: 0.021,
  confusion: { tp: 4590, fp: 262, fn: 410, tn: 12238 },
  perClass: [
    { label: "Normal", precision: 0.97, recall: 0.98, f1: 0.975 },
    { label: "Reconnaissance", precision: 0.94, recall: 0.92, f1: 0.93 },
    { label: "DoS", precision: 0.96, recall: 0.95, f1: 0.955 },
    { label: "Command injection", precision: 0.89, recall: 0.84, f1: 0.865 },
    { label: "Protocol abuse", precision: 0.91, recall: 0.88, f1: 0.895 },
  ],
};

export const demoAudit: AuditEntry[] = Array.from({ length: 30 }, (_, i) => {
  const actions = [
    ["Signed in", "auth"],
    ["Changed alert status to investigating", "alert"],
    ["Marked alert as false positive", "alert"],
    ["Uploaded CSV for analysis", "lab"],
    ["Updated notification settings", "settings"],
    ["Exported alert report", "alert"],
  ] as const;
  const [action, category] = pick(actions);
  return {
    id: `aud-${i}`,
    timestamp: new Date(now - i * 93 * 60_000).toISOString(),
    actor: pick(["demo.operator", "a.rao", "j.mendez", "system"]),
    action,
    category,
    target: category === "alert" ? pick(demoAlerts).id : category === "lab" ? "flows_sample.csv" : "—",
    ip: `10.10.0.${Math.floor(rnd() * 50) + 10}`,
  };
});

/** Simulated traffic volume (MB) for one time bucket. Deterministic per bucket start. */
export function demoTrafficVolume(bucketStartMs: number, bucketMs: number): number {
  const hour = new Date(bucketStartMs).getHours();
  const perHour = 900 + Math.sin(hour / 3) * 300 + ((bucketStartMs / 3_600_000) % 7) * 25;
  return Math.round(perHour * (bucketMs / 3_600_000));
}

/** Simulated flows analysed per hour (demo throughput). */
export const DEMO_FLOWS_PER_HOUR = 53_500;

let demoSeq = 2401;
/** Creates a new simulated alert and prepends it to the demo store. */
export function generateDemoAlert(): Alert {
  const a = ATTACKS[Math.floor(Math.random() * ATTACKS.length)]!;
  const dev = demoDevices[Math.floor(Math.random() * demoDevices.length)]!;
  const sev = (["critical", "high", "medium"] as Severity[])[Math.floor(Math.random() * 3)]!;
  const ts = new Date();
  const score = Math.round((0.75 + Math.random() * 0.24) * 100) / 100;
  const alert: Alert = {
    id: `ALT-${demoSeq++}`,
    title: a.type,
    severity: sev,
    status: "new",
    timestamp: ts.toISOString(),
    sourceIp: `10.20.${Math.floor(Math.random() * 7)}.${Math.floor(Math.random() * 200) + 2}`,
    destIp: dev.ip,
    deviceName: dev.name,
    protocol: a.proto,
    detectionMethod: a.method,
    score,
    reason: `Simulated event generated on demand for ${dev.name} (${a.proto}).`,
    features: [],
    timeline: [{ time: ts.toISOString(), event: `Scored by ${a.method} — ${score}` }],
  };
  demoAlerts.unshift(alert);
  demoAudit.unshift({
    id: `aud-live-${alert.id}`,
    timestamp: ts.toISOString(),
    actor: "system",
    action: `Raised ${sev} alert ${alert.id}`,
    category: "alert",
    target: alert.id,
    ip: "—",
  });
  return alert;
}
