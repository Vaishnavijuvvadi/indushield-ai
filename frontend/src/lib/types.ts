export type Severity = "critical" | "high" | "medium" | "low";
export type AlertStatus = "new" | "investigating" | "resolved" | "false_positive";

export interface Alert {
  id: string;
  title: string;
  severity: Severity;
  status: AlertStatus;
  timestamp: string;
  sourceIp: string;
  destIp: string;
  deviceName: string;
  protocol: string;
  detectionMethod: string;
  score: number;
  reason: string;
  features: { name: string; value: string; baseline: string }[];
  timeline: { time: string; event: string }[];
}

export interface Device {
  id: string;
  name: string;
  type: string;
  model: string;
  ip: string;
  zone: string;
  status: "online" | "warning" | "offline";
  risk: "high" | "medium" | "low";
  lastSeen: string;
  openAlerts: number;
}

export interface DashboardSummary {
  networkStatus: "normal" | "elevated" | "critical";
  trafficProcessedGb: number;
  flowsAnalyzed: number;
  monitoredDevices: number;
  onlineDevices: number;
  suspiciousEvents24h: number;
  severity: { severity: Severity; count: number }[];
  trafficSeries: { hour: string; normal: number; suspicious: number }[];
}

export interface ModelMetrics {
  modelName: string;
  version: string;
  dataset: string;
  evaluatedAt: string;
  precision: number;
  recall: number;
  f1: number;
  accuracy: number;
  falsePositiveRate: number;
  confusion: { tp: number; fp: number; fn: number; tn: number };
  perClass: { label: string; precision: number; recall: number; f1: number }[];
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  category: "auth" | "alert" | "lab" | "settings";
  target: string;
  ip: string;
}

export interface AlertQuery {
  search?: string | undefined;
  severity?: Severity | "all";
  status?: AlertStatus | "all";
  page?: number;
  pageSize?: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CsvAnalysisResult {
  fileName: string;
  rows: number;
  columns: string[];
  preview: Record<string, string>[];
  /** Populated only by the backend ML service. */
  predictions: null | { flagged: number; normal: number };
}

export type TimeRange = "24h" | "7d" | "30d";

export interface DashboardFilters {
  range: TimeRange;
  severity: Severity | "all";
  status: AlertStatus | "all";
  deviceId: string | "all";
}

export interface DashboardView {
  flowsAnalyzed: number;
  monitoredDevices: number;
  onlineDevices: number;
  suspiciousEvents: number;
  criticalAlerts: number;
  severity: { severity: Severity; count: number }[];
  series: { label: string; trafficMb: number; events: number }[];
  recentAlerts: Alert[];
  devices: Device[];
  activity: AuditEntry[];
}
