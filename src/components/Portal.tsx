"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CircuitBoard, Cpu, Database, Server, Workflow } from "lucide-react";
import { Header } from "@/components/Header";
import { RackUnit } from "@/components/RackUnit";
import { useMetricsPolling } from "@/lib/useMetricsPolling";
import { getInfrastructureState } from "@/lib/agent-status.mjs";
import { formatGb, formatPercent } from "@/lib/metrics-format";
import type { ServerConfig } from "@/types/homelab";

interface PortalProps {
  servers: Array<Omit<ServerConfig, "metricsUrl">>;
  refreshIntervalMs: number;
}

interface SummaryMetricProps {
  icon: typeof Cpu;
  label: string;
  value: string;
  detail: string;
}

function SummaryMetric({ icon: Icon, label, value, detail }: SummaryMetricProps): React.JSX.Element {
  return (
    <div className="overview-cell">
      <span className="overview-icon"><Icon aria-hidden="true" size={15} /></span>
      <span className="overview-copy"><small>{label}</small><strong className="mono">{value}</strong><em>{detail}</em></span>
    </div>
  );
}

function mean(values: Array<number | null>): number | null {
  const available = values.filter((value): value is number => value !== null && Number.isFinite(value));
  if (available.length === 0) return null;
  return available.reduce((total, value) => total + value, 0) / available.length;
}

export function Portal({ servers, refreshIntervalMs }: PortalProps): React.JSX.Element {
  const [query, setQuery] = useState("");
  const { data, loading, error, refresh } = useMetricsPolling(Math.max(1000, refreshIntervalMs));
  const machineById = useMemo(() => new Map(data?.machines.map((machine) => [machine.machineId, machine]) ?? []), [data]);
  const onlineCount = data?.machines.filter((machine) => machine.agentOnline).length ?? 0;
  const serviceTotalCount = servers.reduce((total, server) => total + server.services.length, 0);
  const serviceOnlineCount = data?.services.filter((service) => service.state === "online").length ?? 0;
  const hasPartialMetrics = data?.machines.some((machine) => machine.agentStatus === "partial") ?? false;
  const globalState = !data ? "unknown" : getInfrastructureState({
    agentOnlineCount: onlineCount,
    agentTotalCount: servers.length,
    hasPartialMetrics,
    serviceOnlineCount,
    serviceTotalCount,
  });
  const cpuAverage = mean((data?.machines ?? []).map((machine) => machine.cpuPercent));
  const memory = (data?.machines ?? []).reduce(
    (total, machine) => machine.ramUsedGb !== null && machine.ramTotalGb !== null
      ? { used: total.used + machine.ramUsedGb, capacity: total.capacity + machine.ramTotalGb, samples: total.samples + 1 }
      : total,
    { used: 0, capacity: 0, samples: 0 },
  );

  const normalizedQuery = query.trim().toLocaleLowerCase("fr");
  const visibleUnits = servers.flatMap((server, index) => {
    if (!normalizedQuery) return [{ server, index }];
    const hardwareValues = [server.hardware?.cpuModel ?? "", server.hardware?.gpuModel ?? "", server.hardware?.ramTotal ?? "", server.hardware?.storage ?? "", server.hardware?.os ?? ""];
    const serverMatches = [server.name, server.role ?? "", server.rackUnit ?? "", server.host, server.description, ...hardwareValues]
      .some((value) => value.toLocaleLowerCase("fr").includes(normalizedQuery));
    const matchingServices = server.services.filter((service) =>
      [service.name, service.description, service.category].some((value) => value.toLocaleLowerCase("fr").includes(normalizedQuery)),
    );
    if (!serverMatches && matchingServices.length === 0) return [];
    return [{ server: { ...server, services: serverMatches ? server.services : matchingServices }, index }];
  });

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
      <section className="overview-panel" aria-label="Vue d'ensemble de l'infrastructure">
        <div className="overview-heading">
          <div><span className="eyebrow">01 / INFRASTRUCTURE</span><h1>Vue d’ensemble</h1></div>
          <span className={"collection-state " + (loading ? "is-refreshing" : data ? "is-connected" : "is-waiting")}><i aria-hidden="true" />{loading ? "COLLECTE EN COURS" : data ? "DONNÉES EN DIRECT" : "EN ATTENTE DES AGENTS"}</span>
        </div>
        <div className="overview-grid">
          <SummaryMetric icon={Server} label="AGENTS JOIGNABLES" value={data ? onlineCount.toString().padStart(2, "0") + " / " + servers.length.toString().padStart(2, "0") : "-- / " + servers.length.toString().padStart(2, "0")} detail={data ? "RÉPONSE AU POINT DE TÉLÉMÉTRIE" : "PAS DE RELEVÉ"} />
          <SummaryMetric icon={Cpu} label="CHARGE CPU MOYENNE" value={formatPercent(cpuAverage)} detail={cpuAverage === null ? "MESURE INDISPONIBLE" : "SUR LES VALEURS DISPONIBLES"} />
          <SummaryMetric icon={Database} label="MÉMOIRE UTILISÉE" value={memory.samples > 0 ? formatGb(memory.used) + " / " + formatGb(memory.capacity) + " GB" : "—"} detail={memory.samples > 0 ? memory.samples + " MACHINE" + (memory.samples > 1 ? "S" : "") + " MESURÉE" + (memory.samples > 1 ? "S" : "") : "MESURE INDISPONIBLE"} />
          <SummaryMetric icon={Workflow} label="SERVICES DISPONIBLES" value={data ? serviceOnlineCount.toString().padStart(2, "0") + " / " + serviceTotalCount.toString().padStart(2, "0") : "-- / " + serviceTotalCount.toString().padStart(2, "0")} detail={data ? "SONDES HTTP RÉUSSIES" : "PAS DE RELEVÉ"} />
        </div>
      </section>
      {error && <div role="status" className="telemetry-alert"><AlertTriangle aria-hidden="true" size={15} />{error}</div>}
      <section className="rack-section" aria-labelledby="rack-title">
        <div className="rack-section-heading">
          <div><span className="eyebrow">02 / HARDWARE CONTROL SYSTEM</span><h2 id="rack-title">Baie serveur</h2></div>
          <div className="rack-index"><CircuitBoard aria-hidden="true" size={15} /><span>RACK 19&quot;</span><b>{"//"}</b><strong>{String(servers.length).padStart(2, "0")} NŒUDS</strong></div>
        </div>
        <div className="rack-frame" aria-label="Unités de la baie">
          <div className="rack-frame-rail" aria-hidden="true"><span>H</span><i /><i /><i /><i /><small>01 — 03</small></div>
          <div className="rack-grid">
            {visibleUnits.map(({ server, index }) => (
              <RackUnit key={server.id} server={server} index={index} metrics={machineById.get(server.id)} services={data?.services ?? []} hasSnapshot={data !== null} />
            ))}
            {visibleUnits.length === 0 && <div className="empty-rack"><span>AUCUNE UNITÉ CORRESPONDANTE</span><small>Essayez un nom, une adresse, un matériel ou un service.</small></div>}
          </div>
          <div className="rack-frame-rail rack-frame-rail--right" aria-hidden="true"><span>H</span><i /><i /><i /><i /><small>19 IN</small></div>
        </div>
      </section>
      <footer className="portal-footer"><span>HOMELAB CONTROL SYSTEM <b>{"//"}</b> V1</span><span>LES MESURES SONT FOURNIES PAR LES AGENTS CONFIGURÉS</span><span>ACTUALISATION {Math.round(refreshIntervalMs / 1000)} S</span></footer>
    </main>
  );
}
