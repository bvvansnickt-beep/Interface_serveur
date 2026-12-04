import { NextResponse } from "next/server";
import { getServersConfig } from "@/lib/config";
import { checkServer } from "@/lib/health";
import type { PortalHealthResponse, ServerHealthResult, ServiceHealthResult } from "@/types/homelab";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse<PortalHealthResponse | { error: string }>> {
  try {
    const servers = await getServersConfig();
    const settled = await Promise.allSettled(servers.map(checkServer));
    const results: ServerHealthResult[] = settled.map((result, index): ServerHealthResult => {
      if (result.status === "fulfilled") return result.value;
      const server = servers[index];
      return {
        serverId: server?.id ?? "unknown",
        state: "offline",
        services: (server?.services ?? []).map((service): ServiceHealthResult => ({
          serviceId: service.id,
          state: "error",
          latencyMs: null,
        })),
      };
    });
    const services = results.flatMap((server) => server.services);
    const payload: PortalHealthResponse = {
      checkedAt: new Date().toISOString(),
      stats: {
        serversOnline: results.filter((server) => server.state === "online").length,
        serversTotal: results.length,
        servicesOnline: services.filter((service) => service.state === "online").length,
        servicesTotal: services.length,
      },
      servers: results,
    };
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch {
    return NextResponse.json({ error: "Impossible de charger la configuration du portail." }, { status: 500 });
  }
}
