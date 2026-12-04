"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CircuitBoard } from "lucide-react";
import { Header } from "@/components/Header";
import { RackUnit } from "@/components/RackUnit";
import { useMetricsPolling } from "@/lib/useMetricsPolling";
import type { ServerConfig } from "@/types/homelab";

interface PortalProps {
  servers: Array<Omit<ServerConfig, "metricsUrl">>;
  refreshIntervalMs: number;
}

export function Portal({ servers, refreshIntervalMs }: PortalProps): React.JSX.Element {
  const [query, setQuery] = useState("");
  const { data, loading, error, refresh } = useMetricsPolling(Math.max(1000, refreshIntervalMs));
  const machineById = useMemo(() => new Map(data?.machines.map((machine) => [machine.machineId, machine]) ?? []), [data]);
  const onlineCount = data?.machines.filter((machine) => machine.online).length ?? 0;
  const normalizedQuery = query.trim().toLocaleLowerCase("fr");
  const visibleUnits = servers.flatMap((server, index) => {
    if (!normalizedQuery) return [{ server, index }];
    const serverMatches = [server.name, server.role ?? "", server.rackUnit ?? "", server.host]
      .some((value) => value.toLocaleLowerCase("fr").includes(normalizedQuery));
    const matchingServices = server.services.filter((service) => [service.name, service.description, service.category]
      .some((value) => value.toLocaleLowerCase("fr").includes(normalizedQuery)));
    if (!serverMatches && matchingServices.length === 0) return [];
    return [{ server: { ...server, services: serverMatches ? server.services : matchingServices }, index }];
  });

  return (
    <main className="portal-shell">
      <Header
        query={query}
        onQueryChange={setQuery}
        onlineCount={onlineCount}
        totalCount={servers.length}
        refreshing={loading}
        updatedAt={data?.updatedAt ?? null}
        onRefresh={() => void refresh()}
      />
      <div className="section-heading">
        <div><span className="eyebrow">SYSTEM STATUS</span><h1>HARDWARE MONITOR</h1></div>
        <span className="rack-count"><CircuitBoard aria-hidden="true" size={14} /> 19&quot; RACK <b>{"//"}</b> {String(servers.length).padStart(2, "0")} UNITS</span>
      </div>
      {error && <div role="status" className="telemetry-alert"><AlertTriangle aria-hidden="true" size={15} />{error}</div>}
      <div className="rack-grid">
        {visibleUnits.map(({ server, index }) => (
          <RackUnit
            key={server.id}
            server={server}
            index={index}
            metrics={machineById.get(server.id)}
            services={data?.services ?? []}
          />
        ))}
      </div>
      {visibleUnits.length === 0 && <div className="empty-rack"><span>NO MATCHING UNIT</span><small>Recherchez un nom de machine, une unité ou un service.</small></div>}
      <footer className="portal-footer"><span>LAB {"//"} TAIL9E8FB6</span><span>REAL-TIME TELEMETRY <i /> PRIVATE TAILSCALE NETWORK</span><span>AGENT PORT 9101</span></footer>
    </main>
  );
}
