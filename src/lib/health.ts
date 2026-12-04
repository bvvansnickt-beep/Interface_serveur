import "server-only";

import type { HealthState, ServerConfig, ServerHealthResult, ServiceHealthResult } from "@/types/homelab";

const requestTimeoutMs = 2500;

async function probe(url: string): Promise<{ state: HealthState; latencyMs: number | null }> {
  const startedAt = performance.now();
  const signal = AbortSignal.timeout(requestTimeoutMs);
  try {
    let response = await fetch(url, { method: "HEAD", signal, cache: "no-store", redirect: "manual" });
    if (response.status === 405) {
      await response.body?.cancel();
      response = await fetch(url, { method: "GET", signal, cache: "no-store", redirect: "manual" });
      await response.body?.cancel();
    }
    if (response.status < 500) {
      return { state: "online", latencyMs: Math.max(0, Math.round(performance.now() - startedAt)) };
    }
    return { state: "offline", latencyMs: null };
  } catch (error: unknown) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      return { state: "timeout", latencyMs: null };
    }
    return { state: "offline", latencyMs: null };
  }
}

export async function checkServer(server: ServerConfig): Promise<ServerHealthResult> {
  const settled = await Promise.allSettled(
    server.services.map(async (service): Promise<ServiceHealthResult> => ({
      serviceId: service.id,
      ...(await probe(service.url)),
    })),
  );
  const services = settled.map((result, index): ServiceHealthResult => {
    if (result.status === "fulfilled") return result.value;
    return { serviceId: server.services[index]?.id ?? "unknown", state: "error", latencyMs: null };
  });
  return {
    serverId: server.id,
    state: services.some((service) => service.state === "online") ? "online" : "offline",
    services,
  };
}
