export const METRICS_REFRESH_INTERVAL_MS = 5_000;
export const SERVICE_LATENCY_THRESHOLDS_MS = { good: 100, slow: 500 } as const;
export const RESOURCE_THRESHOLDS = { warning: 70, critical: 90 } as const;
export const TEMPERATURE_THRESHOLDS = {
  cpu: { warning: 75, critical: 90 },
  gpu: { warning: 80, critical: 90 },
} as const;

export function getLoadColor(value: number | null): "green" | "amber" | "red" | "neutral" {
  if (value === null || !Number.isFinite(value)) return "neutral";
  if (value >= RESOURCE_THRESHOLDS.critical) return "red";
  if (value >= RESOURCE_THRESHOLDS.warning) return "amber";
  return "green";
}

export function getTemperatureColor(value: number | null, kind: "cpu" | "gpu"): "green" | "amber" | "red" | "neutral" {
  if (value === null || !Number.isFinite(value)) return "neutral";
  const thresholds = TEMPERATURE_THRESHOLDS[kind];
  if (value >= thresholds.critical) return "red";
  if (value >= thresholds.warning) return "amber";
  return "green";
}

export function formatPercent(value: number | null): string {
  return value === null ? "--" : `${value.toFixed(1).padStart(5, "0")} %`;
}

export function formatGb(value: number | null): string {
  return value === null ? "--" : value.toFixed(1).padStart(4, "0");
}

export function formatTemperature(value: number | null): string {
  return value === null ? "-- °C" : `${Math.round(value).toString().padStart(3, "0")} °C`;
}

export function getLatencyColor(value: number | null, state: string | undefined): "green" | "amber" | "red" | "neutral" {
  if (state === undefined) return "neutral";
  if (state !== "online" || value === null) return "red";
  if (value >= SERVICE_LATENCY_THRESHOLDS_MS.slow) return "red";
  if (value >= SERVICE_LATENCY_THRESHOLDS_MS.good) return "amber";
  return "green";
}

export function getServiceStateLabel(state: string | undefined): string {
  if (state === "online") return "ONLINE";
  if (state === "timeout") return "TIMEOUT";
  if (state === "offline") return "OFFLINE";
  if (state === "error") return "ERROR";
  return "CHECKING";
}
