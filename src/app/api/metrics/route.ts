import { NextResponse } from "next/server";
import { getRuntimeConfig } from "@/lib/config";
import { checkServer } from "@/lib/health";
import { fetchMachineMetrics } from "@/lib/telemetry";
import type { MachineMetricsResult, MetricsApiResponse, ServiceAvailabilityResult, ServerConfig } from "@/types/homelab";

export const dynamic = "force-dynamic";

async function collectMachine(server: ServerConfig): Promise<{ machine: MachineMetricsResult; services: ServiceAvailabilityResult[] }> {
  const [machine, health] = await Promise.all([
    fetchMachineMetrics(server),
    checkServer(server),
  ]);
  return {
    machine,
    services: health.services.map((service): ServiceAvailabilityResult => ({
      serverId: server.id,
      serviceId: service.serviceId,
      state: service.state,
      latencyMs: service.latencyMs,
    })),
  };
}

export async function GET(): Promise<NextResponse<MetricsApiResponse | { error: string }>> {
  try {
    const { servers } = await getRuntimeConfig();
    const settled = await Promise.allSettled(servers.map(collectMachine));
    const machines: MachineMetricsResult[] = [];
    const services: ServiceAvailabilityResult[] = [];
    settled.forEach((result, index) => {
      if (result.status === "fulfilled") {
        machines.push(result.value.machine);
        services.push(...result.value.services);
      } else {
        const server = servers[index];
        if (!server) return;
        machines.push({
          machineId: server.id,
          agentStatus: server.metricsUrl ? "unreachable" : "unconfigured",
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
        });
        services.push(...server.services.map((service): ServiceAvailabilityResult => ({
          serverId: server.id,
          serviceId: service.id,
          state: service.url ? "error" : "unknown",
          latencyMs: null,
        })));
      }
    });
    const payload: MetricsApiResponse = { updatedAt: new Date().toISOString(), machines, services };
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch {
    return NextResponse.json({ error: "Impossible de collecter la télémétrie configurée." }, { status: 500 });
  }
}
