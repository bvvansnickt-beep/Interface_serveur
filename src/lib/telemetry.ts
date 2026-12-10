import "server-only";

import { classifyAgentFailure } from "@/lib/agent-status.mjs";
import type { MachineMetricsResult, ServerConfig } from "@/types/homelab";

type MetricField = "cpuPercent" | "cpuTemp" | "ramUsedGb" | "ramTotalGb" | "gpuPercent" | "gpuTemp" | "vramUsedGb" | "vramTotalGb" | "diskPercent";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readMetric(payload: Record<string, unknown>, field: MetricField): number | null {
  const value = payload[field];
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if ((field === "cpuPercent" || field === "gpuPercent" || field === "diskPercent") && (value < 0 || value > 100)) return null;
  if ((field === "cpuTemp" || field === "gpuTemp") && (value < -40 || value > 150)) return null;
  if ((field === "ramTotalGb" || field === "vramTotalGb") && value <= 0) return null;
  if ((field === "ramUsedGb" || field === "vramUsedGb") && value < 0) return null;
  return value;
}

function normalizeUptime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const formatted = value.trim().match(/^(?:(\d+)\s*[dj]\s*)?(\d+)\s*h\s*(\d+)\s*m$/i);
  if (!formatted) return null;
  const days = Number(formatted[1] ?? 0);
  const hours = Number(formatted[2]);
  const minutes = Number(formatted[3]);
  if (![days, hours, minutes].every(Number.isSafeInteger) || hours > 23 || minutes > 59) return null;
  return `${days}d ${hours.toString().padStart(2, "0")}h ${minutes.toString().padStart(2, "0")}m`;
}

function emptyMetrics(machineId: string, agentStatus: MachineMetricsResult["agentStatus"]): MachineMetricsResult {
  return {
    machineId,
    agentStatus,
    agentOnline: false,
    cpuPercent: null,
    cpuTemp: null,
    ramUsedGb: null,
    ramTotalGb: null,
    gpuPercent: null,
    gpuTemp: null,
    vramUsedGb: null,
    vramTotalGb: null,
    diskPercent: null,
    uptime: null,
  };
}

function hasMissingMetrics(result: MachineMetricsResult, hasGpu: boolean): boolean {
  const requiredFields: readonly MetricField[] = ["cpuPercent", "ramUsedGb", "ramTotalGb", "diskPercent"];
  const gpuFields = ["gpuPercent", "gpuTemp", "vramUsedGb", "vramTotalGb"] as const;
  const missingRequiredMetric = requiredFields.some((field) => result[field] === null) || result.uptime === null;
  const missingGpuMetric = hasGpu && gpuFields.some((field) => result[field] === null);
  return missingRequiredMetric || missingGpuMetric;
}

export async function fetchMachineMetrics(server: ServerConfig): Promise<MachineMetricsResult> {
  if (!server.metricsUrl) return emptyMetrics(server.id, "unconfigured");
  try {
    const response = await fetch(server.metricsUrl, {
      method: "GET",
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(1500),
      headers: { Accept: "application/json" },
    });
    if (!response.ok || response.status >= 300) return emptyMetrics(server.id, "error");

    let payload: unknown;
    try {
      payload = await response.json() as unknown;
    } catch {
      return emptyMetrics(server.id, "error");
    }
    if (!isRecord(payload) || typeof payload.online !== "boolean") return emptyMetrics(server.id, "error");
    if (!payload.online) return emptyMetrics(server.id, "unreachable");

    const normalized: MachineMetricsResult = {
      machineId: server.id,
      agentStatus: "online",
      agentOnline: true,
      cpuPercent: readMetric(payload, "cpuPercent"),
      cpuTemp: readMetric(payload, "cpuTemp"),
      ramUsedGb: readMetric(payload, "ramUsedGb"),
      ramTotalGb: readMetric(payload, "ramTotalGb"),
      gpuPercent: readMetric(payload, "gpuPercent"),
      gpuTemp: readMetric(payload, "gpuTemp"),
      vramUsedGb: readMetric(payload, "vramUsedGb"),
      vramTotalGb: readMetric(payload, "vramTotalGb"),
      diskPercent: readMetric(payload, "diskPercent"),
      uptime: normalizeUptime(payload.uptime),
    };
    if (normalized.ramUsedGb !== null && normalized.ramTotalGb !== null && normalized.ramUsedGb > normalized.ramTotalGb) normalized.ramUsedGb = null;
    if (normalized.vramUsedGb !== null && normalized.vramTotalGb !== null && normalized.vramUsedGb > normalized.vramTotalGb) normalized.vramUsedGb = null;
    return { ...normalized, agentStatus: hasMissingMetrics(normalized, Boolean(server.hardware?.gpuModel)) ? "partial" : "online" };
  } catch (error: unknown) {
    return emptyMetrics(server.id, classifyAgentFailure(error));
  }
}
