export interface ServiceConfig {
  id: string;
  name: string;
  url: string;
  icon: string;
  category: string;
  description: string;
}

export interface ServerConfig {
  id: string;
  name: string;
  host: string;
  description: string;
  services: ServiceConfig[];
}

export type HealthState = "online" | "offline" | "timeout" | "error";

export interface ServiceHealthResult {
  serviceId: string;
  state: HealthState;
  latencyMs: number | null;
}

export interface ServerHealthResult {
  serverId: string;
  state: "online" | "offline";
  services: ServiceHealthResult[];
}

export interface PortalHealthResponse {
  checkedAt: string;
  stats: {
    serversOnline: number;
    serversTotal: number;
    servicesOnline: number;
    servicesTotal: number;
  };
  servers: ServerHealthResult[];
}
