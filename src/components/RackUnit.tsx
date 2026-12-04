import { Activity, Cpu, Database, HardDrive, MemoryStick, Monitor, Thermometer, Timer } from "lucide-react";
import { SegmentGauge } from "@/components/SegmentGauge";
import { ServiceTile } from "@/components/ServiceTile";
import { formatGb, formatPercent, formatTemperature, getTemperatureColor } from "@/lib/metrics-format";
import type { MachineMetricsResult, ServiceAvailabilityResult, ServerConfig } from "@/types/homelab";

interface RackUnitProps {
  server: Omit<ServerConfig, "metricsUrl">;
  metrics?: MachineMetricsResult;
  services: ServiceAvailabilityResult[];
  index: number;
}

function ratio(used: number | null, total: number | null): number | null {
  if (used === null || total === null || total <= 0) return null;
  return Math.max(0, Math.min(100, (used / total) * 100));
}

function StaticSpec({ icon: Icon, label, value }: { icon: typeof Cpu; label: string; value?: string }): React.JSX.Element | null {
  if (!value) return null;
  return <div className="spec-row"><Icon aria-hidden="true" size={13} /><span>{label}</span><strong title={value}>{value}</strong></div>;
}

export function RackUnit({ server, metrics, services, index }: RackUnitProps): React.JSX.Element {
  const isOnline = metrics?.online === true;
  const stateUnknown = !metrics || metrics.status === "unconfigured";
  const ramPercent = ratio(metrics?.ramUsedGb ?? null, metrics?.ramTotalGb ?? null);
  const vramPercent = ratio(metrics?.vramUsedGb ?? null, metrics?.vramTotalGb ?? null);
  const overloaded = isOnline && [metrics.cpuPercent, metrics.gpuPercent, metrics.diskPercent, ramPercent].some((value) => value !== null && value >= 90);
  const state = stateUnknown ? "unknown" : !isOnline ? "offline" : overloaded ? "attention" : metrics.status === "partial" ? "partial" : "online";
  const isWorkstation = server.rackUnit === "U03";
  const hardware = server.hardware;

  return (
    <article className={`rack-unit rack-unit--${state}`} aria-labelledby={`unit-title-${server.id}`}>
      <span className="rack-ear rack-ear--left" aria-hidden="true"><i /><i /></span>
      <span className="rack-ear rack-ear--right" aria-hidden="true"><i /><i /></span>
      <div className="rack-face">
        <div className="rack-topline"><span>HOMELAB INFRASTRUCTURE</span><span>UNIT {String(index + 1).padStart(2, "0")} / 03</span></div>
        <div className="rack-heading">
          <span className={`led led--${state}`} aria-hidden="true" />
          <div className="rack-ident">
            <div className="rack-role"><strong>{server.rackUnit ?? `U${String(index + 1).padStart(2, "0")}`}</strong><span>{"//"}</span>{server.role ?? "SERVER UNIT"}</div>
            <h2 id={`unit-title-${server.id}`}>{server.name}</h2>
            <p className="rack-address mono">{server.host}</p>
            <p className="rack-os">{hardware?.os ?? "OS NOT CONFIGURED"}{server.description ? ` // ${server.description}` : ""}</p>
          </div>
          <div className={`state-stamp state-stamp--${state}`}>
            <span>{state === "online" ? "SYSTEM ONLINE" : state === "partial" ? "PARTIAL METRICS" : state === "attention" ? "LOAD ATTENTION" : state === "offline" ? (isWorkstation ? "POWER OFF // STANDBY" : "UNIT OFFLINE") : "TELEMETRY UNKNOWN"}</span>
            <small>{state === "online" ? "AGENT CONNECTED" : state === "partial" ? "AGENT CONNECTED · SENSOR DATA N/A" : state === "attention" ? "RESOURCE ≥ 90%" : state === "offline" ? (isWorkstation ? "AC SMART PLUG / STANDBY" : "AGENT UNREACHABLE") : "AGENT NOT CONFIGURED"}</small>
          </div>
        </div>

        <div className="rack-divider"><span>HARDWARE SPECIFICATION</span><i /></div>
        <div className="spec-grid">
          <StaticSpec icon={Cpu} label="CPU" value={hardware?.cpuModel} />
          <StaticSpec icon={Monitor} label="GPU" value={hardware?.gpuModel} />
          <StaticSpec icon={MemoryStick} label="MEMORY" value={hardware?.ramTotal} />
          <StaticSpec icon={HardDrive} label="STORAGE" value={hardware?.storage} />
          {!hardware?.cpuModel && !hardware?.gpuModel && !hardware?.ramTotal && !hardware?.storage && !hardware?.os && <span className="spec-empty">HARDWARE DATA NOT CONFIGURED</span>}
        </div>

        <div className="rack-divider rack-divider--telemetry"><span>REAL-TIME TELEMETRY</span><i /><span className="poll-tag"><Activity aria-hidden="true" size={11} /> 5 SEC POLL</span></div>
        <div className={`telemetry-grid ${!isOnline ? "telemetry-grid--idle" : ""}`}>
          <SegmentGauge label="CPU LOAD" value={isOnline ? metrics.cpuPercent : null} displayValue={isOnline ? formatPercent(metrics.cpuPercent).replace(" %", "") : "--"} />
          <div className="temperature-readout"><Thermometer aria-hidden="true" size={13} /><span>CPU TEMP</span><strong className={`mono tone-${isOnline ? getTemperatureColor(metrics.cpuTemp, "cpu") : "neutral"}`}>{isOnline ? formatTemperature(metrics.cpuTemp) : "-- °C"}</strong></div>
          <SegmentGauge label="RAM USED" value={isOnline ? ramPercent : null} displayValue={isOnline ? `${formatGb(metrics.ramUsedGb)} / ${formatGb(metrics.ramTotalGb)}` : "-- / --"} suffix={isOnline ? "GB" : ""} />
          <SegmentGauge label="GPU LOAD" value={isOnline ? metrics.gpuPercent : null} displayValue={isOnline ? formatPercent(metrics.gpuPercent).replace(" %", "") : "--"} />
          <div className="temperature-readout"><Thermometer aria-hidden="true" size={13} /><span>GPU TEMP</span><strong className={`mono tone-${isOnline ? getTemperatureColor(metrics.gpuTemp, "gpu") : "neutral"}`}>{isOnline ? formatTemperature(metrics.gpuTemp) : "-- °C"}</strong></div>
          <SegmentGauge label="VRAM USED" value={isOnline ? vramPercent : null} displayValue={isOnline ? `${formatGb(metrics.vramUsedGb)} / ${formatGb(metrics.vramTotalGb)}` : "-- / --"} suffix={isOnline ? "GB" : ""} />
          <SegmentGauge label="DISK USED" value={isOnline ? metrics.diskPercent : null} displayValue={isOnline ? formatPercent(metrics.diskPercent).replace(" %", "") : "--"} />
          <div className="uptime-readout"><Timer aria-hidden="true" size={13} /><span>UPTIME</span><strong className="mono">{isOnline ? metrics.uptime ?? "--" : "--"}</strong></div>
        </div>
        {isWorkstation && !isOnline && <p className="standby-note"><Database aria-hidden="true" size={12} /> Standby déduit de l&apos;absence de réponse de l&apos;agent ; aucune consommation électrique n&apos;est mesurée.</p>}

        {server.services.length > 0 && <>
          <div className="rack-divider rack-divider--services"><span>NETWORK SERVICES</span><i /><span className="poll-tag">{server.services.length.toString().padStart(2, "0")} ENDPOINTS</span></div>
          <div className="service-grid">{server.services.map((service) => <ServiceTile key={service.id} service={service} status={services.find((result) => result.serverId === server.id && result.serviceId === service.id)} />)}</div>
        </>}
        <div className="rack-bottomline"><span>HARDWARE MONITOR</span><span>{state === "online" || state === "partial" || state === "attention" ? "LINK ESTABLISHED" : state === "offline" ? "NO TELEMETRY" : "AWAITING AGENT"}</span></div>
      </div>
    </article>
  );
}
