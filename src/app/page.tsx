import { Portal } from "@/components/Portal";
import { getServersConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function HomePage(): Promise<React.JSX.Element> {
  const servers = await getServersConfig();
  const portalServers = servers.map((server) => ({
    id: server.id,
    rackUnit: server.rackUnit,
    role: server.role,
    name: server.name,
    host: server.host,
    description: server.description,
    hardware: server.hardware,
    services: server.services,
  }));
  return <Portal servers={portalServers} refreshIntervalMs={Number(process.env.REFRESH_INTERVAL_MS) || 5000} />;
}
