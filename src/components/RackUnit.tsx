import { Activity, Cpu, Database, HardDrive, MemoryStick, Monitor, Thermometer, Timer } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SegmentGauge } from "@/components/SegmentGauge";
import { ServiceTile } from "@/components/ServiceTile";
import { formatGb, formatPercent, formatTemperature, getTemperatureColor } from "@/lib/metrics-format";
import { getAgentStatusLabel } from "@/lib/agent-status.mjs";
import { findServiceStatus } from "@/lib/service-status.mjs";
import type { MachineMetricsResult, ServiceAvailabilityResult, ServerConfig } from "@/types/homelab";

interface RackUnitProps {
  server: Omit<ServerConfig, "metricsUrl">;
  metrics?: MachineMetricsResult;
  services: ServiceAvailabilityResult[];
  index: number;
  hasSnapshot: boolean;
  searchMatch?: boolean;
}

interface HardwareRowProps {
  icon: LucideIcon;
  label: string;
  value?: string;
}

function ratio(used: number | null, total: number | null): number | null {
  if (used === null || total === null || total <= 0) return null;
  return Math.max(0, Math.min(100, (used / total) * 100));
}

function HardwareRow({ icon: Icon, label, value }: HardwareRowProps): React.JSX.Element | null {
  if (!value) return null;
  return <div className="hardware-row"><Icon aria-hidden="true" size={13} /><span>{label}</span><strong title={value}>{value}</strong></div>;
}

function Temperature({ label, value, kind }: { label: string; value: number | null; kind: "cpu" | "gpu" }): React.JSX.Element {
  const tone = getTemperatureColor(value, kind);
  return <div className="temperature-readout"><Thermometer aria-hidden="true" size={13} /><span>{label}</span><strong className={"mono tone-" + tone}>{formatTemperature(value)}</strong></div>;
}

export function RackUnit({ server, metrics, services, index, hasSnapshot, searchMatch }: RackUnitProps): React.JSX.Element {
  const isOnline = metrics?.agentOnline === true;
  const stateUnknown = !metrics || metrics.agentStatus === "unconfigured";
  const ramPercent = ratio(metrics?.ramUsedGb ?? null, metrics?.ramTotalGb ?? null);
  const gpuValues = [metrics?.gpuPercent ?? null, metrics?.gpuTemp ?? null, metrics?.vramUsedGb ?? null, metrics?.vramTotalGb ?? null];
  const hasGpu = Boolean(server.hardware?.gpuModel || gpuValues.some((value) => value !== null));
  const overloaded = isOnline && [metrics.cpuPercent, metrics.gpuPercent, metrics.diskPercent, ramPercent].some((value) => value !== null && value >= 90);
  const state = stateUnknown ? "unknown" : !isOnline ? "offline" : metrics.agentStatus === "partial" ? "partial" : overloaded ? "attention" : "online";
  const agentStatusLabel = metrics?.agentStatus === "unreachable" || metrics?.agentStatus === "timeout" || metrics?.agentStatus === "error"
    ? getAgentStatusLabel(metrics.agentStatus)
    : "AGENT INJOIGNABLE";
  const stateText = state === "online" ? "EN LIGNE" : state === "partial" ? "MESURES PARTIELLES" : state === "attention" ? "CHARGE ÉLEVÉE" : state === "offline" ? agentStatusLabel : "INCONNU";
  const stateSubline = state === "online" ? "AGENT CONNECTÉ" : state === "partial" ? "AGENT CONNECTÉ · DONNÉES INCOMPLÈTES" : state === "attention" ? "RESSOURCE ≥ 90 %" : state === "offline" ? agentStatusLabel : "EN ATTENTE DU PREMIER RELEVÉ";
  const hardware = server.hardware;
  const serviceCount = server.services.length;
  const onlineServices = hasSnapshot ? services.filter((service) => service.serverId === server.id && service.state === "online").length : null;
  const rackPosition = server.rackUnit ?? "U" + String(index + 1).padStart(2, "0");
  const unitStyle = rackPosition.toLowerCase();

  return (
    <article className={"rack-unit rack-unit--" + state + " rack-unit--" + unitStyle + (searchMatch === true ? " rack-unit--search-match" : "")} aria-labelledby={"unit-title-" + server.id}>
      <span className="rack-screw rack-screw--top" aria-hidden="true" />
      <span className="rack-screw rack-screw--bottom" aria-hidden="true" />
      <span className="rack-screw rack-screw--top-right" aria-hidden="true" />
      <span className="rack-screw rack-screw--bottom-right" aria-hidden="true" />
      <div className="rack-face">
        <div className="rack-unit-topline">
          <span>HLP / {rackPosition} · CONTROL NODE</span>
          <span className="rack-vent-array" aria-hidden="true">{Array.from({ length: 12 }, (_, slot) => <i key={slot} />)}</span>
          <span>19 IN · 1U · {String(index + 1).padStart(2, "0")} / 03</span>
        </div>

        <div className="rack-layout">
          <section className="rack-identity" aria-label={"Identité matérielle " + server.name}>
            <div className="rack-status-row">
              <i className={"led led--" + state} aria-hidden="true" />
              <strong className={"unit-state unit-state--" + state}>{stateText}</strong>
              <span className="rack-agent">{metrics?.agentStatus === "partial" ? "AGENT / PARTIAL" : metrics?.agentOnline ? "AGENT / OK" : metrics?.agentStatus === "timeout" ? "AGENT / TIMEOUT" : metrics?.agentStatus === "error" ? "AGENT / ERROR" : metrics?.agentStatus === "unreachable" ? "AGENT / LOST" : "AGENT / —"}</span>
            </div>
            <p className="rack-role"><strong>{server.rackUnit ?? "U" + String(index + 1).padStart(2, "0")}</strong><span>{"//"}</span>{server.role ?? "NŒUD SERVEUR"}</p>
            <h3 id={"unit-title-" + server.id}>{server.name}</h3>
            <p className="rack-description">{server.description || "Aucune description renseignée."}</p>
            <p className="rack-address mono">{server.host}<span>TAILSCALE</span></p>
            <p className="rack-system">{hardware?.os ?? "SYSTÈME NON RENSEIGNÉ"}</p>
            <div className="hardware-specs">
              <HardwareRow icon={Cpu} label="CPU" value={hardware?.cpuModel} />
              <HardwareRow icon={Monitor} label="GPU" value={hardware?.gpuModel} />
              <HardwareRow icon={MemoryStick} label="RAM" value={hardware?.ramTotal} />
              <HardwareRow icon={HardDrive} label="STOCKAGE" value={hardware?.storage} />
              {!hardware?.cpuModel && !hardware?.gpuModel && !hardware?.ramTotal && !hardware?.storage && <span className="hardware-empty">SPÉCIFICATIONS NON CONFIGURÉES</span>}
            </div>
          </section>

          <section className={"rack-telemetry" + (!isOnline ? " rack-telemetry--idle" : "")} aria-label={"Télémétrie de " + server.name}>
            <div className="rack-subhead"><span>MESURES EN DIRECT</span><small><Activity aria-hidden="true" size={11} /> POLL / 05 S</small></div>
            <div className="telemetry-grid">
              <SegmentGauge label="CPU" value={isOnline ? metrics.cpuPercent : null} displayValue={isOnline ? formatPercent(metrics.cpuPercent).replace(" %", "") : "—"} />
              <SegmentGauge label="RAM" value={isOnline ? ramPercent : null} displayValue={isOnline ? formatGb(metrics.ramUsedGb) + " / " + formatGb(metrics.ramTotalGb) : "— / —"} suffix={isOnline ? "GB" : ""} />
              <SegmentGauge label="DISQUE" value={isOnline ? metrics.diskPercent : null} displayValue={isOnline ? formatPercent(metrics.diskPercent).replace(" %", "") : "—"} />
              {hasGpu && <SegmentGauge label="GPU" value={isOnline ? metrics.gpuPercent : null} displayValue={isOnline ? formatPercent(metrics.gpuPercent).replace(" %", "") : "—"} />}
            </div>
            <div className="telemetry-foot">
              {isOnline && <Temperature label="CPU TEMP" value={metrics.cpuTemp} kind="cpu" />}
              {hasGpu && <Temperature label="GPU TEMP" value={isOnline ? metrics.gpuTemp : null} kind="gpu" />}
              {hasGpu && <SegmentGauge label="VRAM" value={isOnline ? ratio(metrics.vramUsedGb, metrics.vramTotalGb) : null} displayValue={isOnline ? formatGb(metrics.vramUsedGb) + " / " + formatGb(metrics.vramTotalGb) : "— / —"} suffix={isOnline ? "GB" : ""} segments={14} />}
              <div className="uptime-readout"><Timer aria-hidden="true" size={13} /><span>UPTIME</span><strong className="mono">{isOnline ? metrics.uptime ?? "—" : "—"}</strong></div>
            </div>
            {state === "offline" && server.rackUnit === "U03" && <p className="standby-note"><Database aria-hidden="true" size={12} /> Poste potentiellement arrêté. L’absence de l’agent ne confirme pas l’état de la prise.</p>}
            {overloaded && <p className="load-note"><Activity aria-hidden="true" size={12} /> Une ressource mesurée dépasse le seuil d’alerte.</p>}
            {stateUnknown && <p className="unknown-note">Les mesures apparaîtront à la première réponse de l’agent.</p>}
            <span className="sr-only">{stateSubline}</span>
          </section>

          <section className="rack-services" aria-label={"Services de " + server.name}>
            <div className="rack-subhead"><span>SERVICES HÉBERGÉS</span><small>{onlineServices === null ? "--" : String(onlineServices).padStart(2, "0")} / {String(serviceCount).padStart(2, "0")} EN LIGNE</small></div>
            {serviceCount > 0
              ? <div className="service-grid">{server.services.map((service) => <ServiceTile key={service.id} service={service} serverName={server.name} status={findServiceStatus(services, server.id, service.id)} />)}</div>
              : <div className="service-empty"><span>AUCUN SERVICE DÉCLARÉ</span><small>Ajouter des services dans la configuration du nœud.</small></div>}
          </section>
        </div>

        <div className="rack-bottomline"><span>ASSET POSITION <b>{rackPosition}</b></span><span>{stateSubline}</span><span>19 IN / 1U</span></div>
      </div>
    </article>
  );
}
