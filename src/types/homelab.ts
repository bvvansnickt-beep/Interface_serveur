export interface ServiceConfig {
  id: string;
  name: string;
  url?: string;
  icon: string;
  category: string;
  description: string;
}

export interface PortalRuntimeConfig {
  servers: ServerConfig[];
  unassignedServices: ServiceConfig[];
}

export interface HardwareConfig {
  cpuModel?: string;
  gpuModel?: string;
  ramTotal?: string;
  storage?: string;
  os?: string;
}

export interface ServerConfig {
  id: string;
  name: string;
  host: string;
  description: string;
  rackUnit?: string;
  role?: string;
  hardware?: HardwareConfig;
  metricsUrl?: string;
  services: ServiceConfig[];
}

export type HealthState = "online" | "offline" | "timeout" | "error" | "unknown";

export interface ServiceHealthResult {
  serviceId: string;
  state: HealthState;
  latencyMs: number | null;
}

export interface ServerHealthResult {
  serverId: string;
  state: "online" | "offline" | "unknown";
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

export type AgentTelemetryStatus = "online" | "partial" | "unreachable" | "timeout" | "error" | "unconfigured";

export interface MachineMetricsResult {
  machineId: string;
  agentStatus: AgentTelemetryStatus;
  agentOnline: boolean;
  cpuPercent: number | null;
  cpuTemp: number | null;
  ramUsedGb: number | null;
  ramTotalGb: number | null;
  gpuPercent: number | null;
  gpuTemp: number | null;
  vramUsedGb: number | null;
  vramTotalGb: number | null;
  diskPercent: number | null;
  uptime: string | null;
}

export interface ServiceAvailabilityResult {
  serverId: string;
  serviceId: string;
  state: HealthState;
  latencyMs: number | null;
}

export interface MetricsApiResponse {
  updatedAt: string;
  machines: MachineMetricsResult[];
  services: ServiceAvailabilityResult[];
}
