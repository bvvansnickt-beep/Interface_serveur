"use client";

import { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Header } from "@/components/Header";
import { PortalNavigation, type PortalSection } from "@/components/PortalNavigation";
import {
  InfrastructureSection,
  MonitoringSection,
  OverviewSection,
  ServicesSection,
  SettingsSection,
  StorageSection,
} from "@/components/PortalSections";
import { useMetricsPolling } from "@/lib/useMetricsPolling";
import { getInfrastructureState } from "@/lib/agent-status.mjs";
import type { ServerConfig, ServiceConfig } from "@/types/homelab";

interface PortalProps {
  servers: Array<Omit<ServerConfig, "metricsUrl">>;
  unassignedServices: ServiceConfig[];
  refreshIntervalMs: number;
}

export function Portal({ servers, unassignedServices, refreshIntervalMs }: PortalProps): React.JSX.Element {
  const [query, setQuery] = useState("");
  const [activeSection, setActiveSection] = useState<PortalSection>("infrastructure");
  const { data, loading, error, refresh } = useMetricsPolling(Math.max(1000, refreshIntervalMs));
  const machineById = useMemo(() => new Map(data?.machines.map((machine) => [machine.machineId, machine]) ?? []), [data]);
  const onlineCount = data?.machines.filter((machine) => machine.agentOnline).length ?? 0;
  const serviceTotalCount = servers.reduce((total, server) => total + server.services.length, unassignedServices.length);
  const serviceOnlineCount = data?.services.filter((service) => service.state === "online").length ?? 0;
  const hasPartialMetrics = data?.machines.some((machine) => machine.agentStatus === "partial") ?? false;
  const globalState = !data ? "unknown" : getInfrastructureState({
    agentOnlineCount: onlineCount,
    agentTotalCount: servers.length,
    hasPartialMetrics,
    serviceOnlineCount,
    serviceTotalCount,
  });
  const sharedProps = {
    servers,
    unassignedServices,
    metricsById: machineById,
    services: data?.services ?? [],
    hasSnapshot: data !== null,
    query,
  };
  const inspectServer = (serverId: string): void => {
    const server = servers.find((candidate) => candidate.id === serverId);
    if (!server) return;
    setQuery(server.name);
    setActiveSection("infrastructure");
  };

  return (
    <main className="portal-shell">
      <Header
        query={query}
        onQueryChange={setQuery}
        onlineCount={data ? onlineCount : null}
        totalCount={servers.length}
        serviceOnlineCount={data ? serviceOnlineCount : null}
        serviceTotalCount={serviceTotalCount}
        globalState={globalState}
        refreshing={loading}
        updatedAt={data?.updatedAt ?? null}
        onRefresh={() => void refresh()}
      />
      <PortalNavigation activeSection={activeSection} onSelect={setActiveSection} />
      {error && <div role="status" className="telemetry-alert"><AlertTriangle aria-hidden="true" size={15} />{error}</div>}
      <div className="portal-content" key={activeSection}>
        {activeSection === "overview" && <OverviewSection {...sharedProps} onInspectServer={inspectServer} />}
        {activeSection === "infrastructure" && <InfrastructureSection {...sharedProps} />}
        {activeSection === "services" && <ServicesSection {...sharedProps} />}
        {activeSection === "monitoring" && <MonitoringSection {...sharedProps} />}
        {activeSection === "storage" && <StorageSection {...sharedProps} />}
        {activeSection === "settings" && <SettingsSection {...sharedProps} refreshIntervalMs={Math.max(1000, refreshIntervalMs)} />}
      </div>
      <footer className="portal-footer"><span>HOMELAB CONTROL SYSTEM <b>{"//"}</b> V2</span><span>AGENTS, SERVICES ET HÔTES · ÉTATS INDÉPENDANTS</span><span>ACTUALISATION {Math.round(refreshIntervalMs / 1000)} S</span></footer>
    </main>
  );
}
