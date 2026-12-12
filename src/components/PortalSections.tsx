import { Activity, AlertTriangle, Check, Clock3, Database, HardDrive, Layers3, Server, Settings2, Thermometer } from "lucide-react";
import { RackUnit } from "@/components/RackUnit";
import { SegmentGauge } from "@/components/SegmentGauge";
import { ServiceTile } from "@/components/ServiceTile";
import { formatGb, formatPercent, formatTemperature } from "@/lib/metrics-format";
import { getAgentStatusLabel } from "@/lib/agent-status.mjs";
import { createInfrastructureRoster } from "@/lib/infrastructure-roster.mjs";
import { findServiceStatus, summarizeServiceAvailability, UNASSIGNED_SERVER_ID } from "@/lib/service-status.mjs";
import type { MachineMetricsResult, MetricsApiResponse, ServerConfig, ServiceConfig, ServiceAvailabilityResult } from "@/types/homelab";

export type PortalServer = Omit<ServerConfig, "metricsUrl">;

interface SharedViewProps {
  servers: PortalServer[];
  unassignedServices: ServiceConfig[];
  metricsById: ReadonlyMap<string, MachineMetricsResult>;
  services: MetricsApiResponse["services"];
  hasSnapshot: boolean;
  query: string;
}

function normalized(value: string): string {
  return value.trim().toLocaleLowerCase("fr");
}

function serverMatches(server: PortalServer, query: string): boolean {
  if (!query) return true;
  const hardware = server.hardware;
  return [server.name, server.host, server.role ?? "", server.rackUnit ?? "", server.description, hardware?.cpuModel ?? "", hardware?.gpuModel ?? "", hardware?.storage ?? "", hardware?.os ?? ""]
    .some((value) => normalized(value).includes(query));
}

function serviceMatches(server: PortalServer, service: PortalServer["services"][number], query: string): boolean {
  if (!query) return true;
  return [service.name, service.description, service.category, server.name, server.rackUnit ?? ""]
    .some((value) => normalized(value).includes(query));
}

function ViewHeading({ index, title, description, trailing }: { index: string; title: string; description: string; trailing?: React.ReactNode }): React.JSX.Element {
  return (
    <div className="view-heading">
      <div><span className="eyebrow">{index} / HOMELAB CONTROL</span><h1>{title}</h1><p>{description}</p></div>
      {trailing && <div className="view-heading__trailing">{trailing}</div>}
    </div>
  );
}

function PanelLabel({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <div className="panel-label"><span>{children}</span><i aria-hidden="true" /></div>;
}

function agentLabel(metrics: MachineMetricsResult | undefined): string {
  if (!metrics) return "EN ATTENTE DU PREMIER RELEVÉ";
  return getAgentStatusLabel(metrics.agentStatus);
}

function unassignedServiceMatches(service: ServiceConfig, query: string): boolean {
  if (!query) return true;
  return [service.name, service.description, service.category, "hôte à identifier", "unknown"]
    .some((value) => normalized(value).includes(query));
}

function ServiceCategoryGroups({ services, serverName, statusFor }: { services: ServiceConfig[]; serverName?: string; statusFor: (serviceId: string) => ServiceAvailabilityResult | undefined }): React.JSX.Element {
  const categories = [...new Set(services.map((service) => service.category))].sort((left, right) => left.localeCompare(right, "fr"));
  return (
    <>
      {categories.map((category) => {
        const categorized = services.filter((service) => service.category === category);
        return (
          <div className="service-category" key={category}>
            <div className="service-category__heading"><span>{category.toUpperCase()}</span><small>{String(categorized.length).padStart(2, "0")} MODULE{categorized.length > 1 ? "S" : ""}</small></div>
            <div className="service-catalog__grid">{categorized.map((service) => <ServiceTile key={service.id} service={service} serverName={serverName} status={statusFor(service.id)} />)}</div>
          </div>
        );
      })}
    </>
  );
}

function machineTone(metrics: MachineMetricsResult | undefined): string {
  if (!metrics) return "unknown";
  if (metrics.agentStatus === "partial") return "partial";
  return metrics.agentOnline ? "online" : "offline";
}

export function OverviewSection({ servers, unassignedServices, metricsById, services, hasSnapshot, query, onInspectServer }: SharedViewProps & { onInspectServer: (serverId: string) => void }): React.JSX.Element {
  const normalizedQuery = normalized(query);
  const visibleServers = servers.filter((server) => serverMatches(server, normalizedQuery)
    || server.services.some((service) => serviceMatches(server, service, normalizedQuery)));
  const agentsOnline = servers.filter((server) => metricsById.get(server.id)?.agentOnline).length;
  const agentsPartial = servers.filter((server) => metricsById.get(server.id)?.agentStatus === "partial").length;
  const configuredServices = servers.flatMap((server) => server.services.map((service) => ({ serverId: server.id, serviceId: service.id })))
    .concat(unassignedServices.map((service) => ({ serverId: UNASSIGNED_SERVER_ID, serviceId: service.id })));
  const serviceSummary = summarizeServiceAvailability(configuredServices, services, hasSnapshot);
  const serviceTotal = servers.reduce((total, server) => total + server.services.length, unassignedServices.length);
  const agentsUnavailable = servers.filter((server) => {
    const agent = metricsById.get(server.id);
    return agent !== undefined && !agent.agentOnline && agent.agentStatus !== "unconfigured";
  }).length;
  const agentsUnconfigured = servers.filter((server) => metricsById.get(server.id)?.agentStatus === "unconfigured").length;

  return (
    <div className="portal-view">
      <ViewHeading index="01" title="Vue d’ensemble" description="État opérationnel des nœuds, agents et services configurés." trailing={<span className="live-stamp"><i aria-hidden="true" />{hasSnapshot ? "SNAPSHOT API REÇU" : "EN ATTENTE DU PREMIER RELEVÉ"}</span>} />
      <section className="overview-stage" aria-label="Registre des nœuds">
        <div className="overview-stage__instrument">
          <span className="eyebrow">HLP / CONTROL SURFACE</span>
          <div className="overview-stage__quantity"><strong>{String(servers.length).padStart(2, "0")}</strong><span>NŒUDS<br />ENREGISTRÉS</span></div>
          <div className="overview-stage__status"><i aria-hidden="true" /><span>AGENTS JOIGNABLES</span><strong>{hasSnapshot ? `${agentsOnline} / ${servers.length}` : "— / " + servers.length}</strong></div>
          <div className="overview-stage__trim"><span>LIVE TELEMETRY</span><span>HOMELAB / 01</span></div>
        </div>
        <div className="overview-stage__register">
          <PanelLabel>REGISTRE DES UNITÉS · ÉTAT DE L’AGENT</PanelLabel>
          {visibleServers.map((server, index) => {
            const metrics = metricsById.get(server.id);
            const tone = machineTone(metrics);
            return (
              <div className="overview-stage__row" key={server.id}>
                <span className="overview-stage__rack">{server.rackUnit ?? `U${String(index + 1).padStart(2, "0")}`}</span>
                <span className="overview-stage__identity"><strong>{server.name}</strong><small>{server.role ?? server.hardware?.os ?? "NŒUD SERVEUR"}</small></span>
                <span className="overview-stage__agent"><i className={`led led--${tone}`} aria-hidden="true" /><span>{agentLabel(metrics)}</span></span>
                <span className="overview-stage__service-count">{String(server.services.length).padStart(2, "0")} SVC</span>
                <button type="button" className="overview-stage__open" onClick={() => onInspectServer(server.id)} aria-label={`Ouvrir la faceplate de ${server.name}`}>OUVRIR <Activity aria-hidden="true" size={13} /></button>
              </div>
            );
          })}
          {visibleServers.length === 0 && <div className="overview-stage__empty">AUCUN NŒUD CORRESPONDANT</div>}
        </div>
      </section>
      <section className="overview-panel overview-panel--enhanced" aria-label="État général du homelab">
        <PanelLabel>INFRASTRUCTURE · SYNTHÈSE</PanelLabel>
        <div className="overview-grid">
          <div className="overview-cell"><span className="overview-icon"><Server aria-hidden="true" size={15} /></span><span className="overview-copy"><small>NŒUDS CONFIGURÉS</small><strong className="mono">{String(servers.length).padStart(2, "0")}</strong><em>{hasSnapshot ? `${agentsOnline} AGENT${agentsOnline > 1 ? "S" : ""} JOIGNABLE${agentsOnline > 1 ? "S" : ""}` : "PAS DE SNAPSHOT"}</em></span></div>
          <div className="overview-cell"><span className="overview-icon"><Activity aria-hidden="true" size={15} /></span><span className="overview-copy"><small>AGENTS NON JOIGNABLES</small><strong className="mono">{hasSnapshot ? String(agentsUnavailable).padStart(2, "0") : "—"}</strong><em>{hasSnapshot ? "TIMEOUT · ERREUR · PERTE RÉSEAU" : "AUCUN SNAPSHOT"}</em></span></div>
          <div className="overview-cell"><span className="overview-icon"><Server aria-hidden="true" size={15} /></span><span className="overview-copy"><small>AGENTS NON CONFIGURÉS</small><strong className="mono">{hasSnapshot ? String(agentsUnconfigured).padStart(2, "0") : "—"}</strong><em>{hasSnapshot ? "AUCUNE URL DE COLLECTE" : "AUCUN SNAPSHOT"}</em></span></div>
          <div className="overview-cell"><span className="overview-icon"><Layers3 aria-hidden="true" size={15} /></span><span className="overview-copy"><small>MESURES PARTIELLES</small><strong className="mono">{hasSnapshot ? String(agentsPartial).padStart(2, "0") : "—"}</strong><em>{hasSnapshot ? "AGENT JOIGNABLE · VALEURS N/A" : "AUCUN SNAPSHOT"}</em></span></div>
          <div className="overview-cell"><span className="overview-icon"><Check aria-hidden="true" size={15} /></span><span className="overview-copy"><small>SERVICES ONLINE</small><strong className="mono">{hasSnapshot ? `${String(serviceSummary.online).padStart(2, "0")} / ${String(serviceTotal).padStart(2, "0")}` : `— / ${String(serviceTotal).padStart(2, "0")}`}</strong><em>{hasSnapshot ? "SONDES HTTP RÉUSSIES" : "AUCUN SNAPSHOT"}</em></span></div>
          <div className="overview-cell"><span className="overview-icon"><AlertTriangle aria-hidden="true" size={15} /></span><span className="overview-copy"><small>SERVICES INDISPONIBLES</small><strong className="mono">{hasSnapshot ? String(serviceSummary.unavailable).padStart(2, "0") : "—"}</strong><em>{hasSnapshot ? `${serviceSummary.offline} OFFLINE · TIMEOUT / ERROR DISTINCTS` : "AUCUN SNAPSHOT"}</em></span></div>
          <div className="overview-cell"><span className="overview-icon"><Layers3 aria-hidden="true" size={15} /></span><span className="overview-copy"><small>SERVICES UNKNOWN</small><strong className="mono">{serviceSummary.unknown === null ? "—" : String(serviceSummary.unknown).padStart(2, "0")}</strong><em>{hasSnapshot ? "AUCUN RÉSULTAT ASSOCIÉ" : "AUCUN SNAPSHOT"}</em></span></div>
        </div>
      </section>

      <section className="overview-live" aria-label="État de collecte">
        <div><span className="overview-live__mark"><Activity aria-hidden="true" size={15} /></span><span><strong>Collecte indépendante</strong><small>La santé d’un agent n’altère pas celle des services du même hôte.</small></span></div>
        <span className="mono">API /api/metrics</span>
      </section>
    </div>
  );
}

export function InfrastructureSection({ servers, metricsById, services, hasSnapshot, query }: SharedViewProps): React.JSX.Element {
  const normalizedQuery = normalized(query);
  const roster = createInfrastructureRoster(servers, normalizedQuery, serverMatches, serviceMatches);
  return (
    <div className="portal-view">
      <ViewHeading index="02" title="Infrastructure" description="Machines physiques, télémétrie et services associés dans le rack." trailing={<span className="rack-index"><Server aria-hidden="true" size={15} /> RACK 19&quot; <b>{"//"}</b> <strong>{String(servers.length).padStart(2, "0")} UNITÉS PRÉSERVÉES</strong></span>} />
      {normalizedQuery && <p className="rack-search-note" role="status">Recherche active · l’unité correspondante est repérée, les autres machines restent dans le rack.</p>}
      <div className="rack-frame" aria-label="Unités de la baie">
        <div className="rack-frame-rail" aria-hidden="true"><span>H</span><i /><i /><i /><i /><small>01 — 03</small></div>
        <div className="rack-grid">
          {roster.map(({ server, index, isSearchMatch }) => <RackUnit key={server.id} server={server} index={index} metrics={metricsById.get(server.id)} services={services} hasSnapshot={hasSnapshot} searchMatch={normalizedQuery ? isSearchMatch : undefined} />)}
        </div>
        <div className="rack-frame-rail rack-frame-rail--right" aria-hidden="true"><span>H</span><i /><i /><i /><i /><small>19 IN</small></div>
      </div>
    </div>
  );
}

export function ServicesSection({ servers, unassignedServices, services, hasSnapshot, query }: SharedViewProps): React.JSX.Element {
  const normalizedQuery = normalized(query);
  const pendingServices = unassignedServices.filter((service) => unassignedServiceMatches(service, normalizedQuery));
  const serviceCount = servers.reduce((count, server) => count + server.services.filter((service) => serviceMatches(server, service, normalizedQuery)).length, pendingServices.length);
  return (
    <div className="portal-view">
      <ViewHeading index="03" title="Services" description="Catalogue des services réellement déclarés par le manifeste runtime." trailing={<span className="mono view-counter">{String(serviceCount).padStart(2, "0")} ENTRÉES</span>} />
      {serviceCount === 0 ? (
        <div className="empty-rack service-catalog-empty"><span>AUCUN SERVICE CONFIGURÉ</span><small>Ajoutez un service vérifié au manifeste privé pour le faire apparaître ici.</small></div>
      ) : (
        <div className="service-catalog">
          {servers.map((server, index) => {
            const filtered = server.services.filter((service) => serviceMatches(server, service, normalizedQuery));
            if (filtered.length === 0) return null;
            const rackId = server.rackUnit ?? `U${String(index + 1).padStart(2, "0")}`;
            return (
              <section className="service-group" key={server.id} aria-labelledby={`service-group-${server.id}`}>
                <div className="service-group__heading"><span className="service-group__rack">{rackId}</span><div><h2 id={`service-group-${server.id}`}>{server.name}</h2><p>{server.role ?? server.hardware?.os ?? "HÔTE HOMELAB"}</p></div><span className="service-group__count">{String(filtered.length).padStart(2, "0")} SERVICES</span></div>
                <ServiceCategoryGroups services={filtered} serverName={server.name} statusFor={(serviceId) => findServiceStatus(services, server.id, serviceId)} />
              </section>
            );
          })}
          {pendingServices.length > 0 && (
            <section className="service-group service-group--unassigned" aria-labelledby="service-group-unassigned">
              <div className="service-group__heading"><span className="service-group__rack">??</span><div><h2 id="service-group-unassigned">Hôte à identifier</h2><p>EMPLACEMENT NON CONFIRMÉ · AUCUNE URL D’ACCÈS</p></div><span className="service-group__count">{String(pendingServices.length).padStart(2, "0")} SERVICES UNKNOWN</span></div>
              <ServiceCategoryGroups services={pendingServices} statusFor={(serviceId) => findServiceStatus(services, UNASSIGNED_SERVER_ID, serviceId)} />
            </section>
          )}
        </div>
      )}
      <p className="view-note"><AlertTriangle aria-hidden="true" size={14} />{hasSnapshot ? "La disponibilité est sondée service par service; elle ne déduit pas l’état de l’agent." : "Les états apparaîtront après la première réponse valide de l’API."}</p>
    </div>
  );
}

function memoryRatio(metrics: MachineMetricsResult | undefined): number | null {
  if (!metrics || metrics.ramUsedGb === null || metrics.ramTotalGb === null || metrics.ramTotalGb <= 0) return null;
  return Math.min(100, metrics.ramUsedGb * 100 / metrics.ramTotalGb);
}

function vramRatio(metrics: MachineMetricsResult | undefined): number | null {
  if (!metrics || metrics.vramUsedGb === null || metrics.vramTotalGb === null || metrics.vramTotalGb <= 0) return null;
  return Math.min(100, metrics.vramUsedGb * 100 / metrics.vramTotalGb);
}

export function MonitoringSection({ servers, metricsById, query, hasSnapshot }: SharedViewProps): React.JSX.Element {
  const normalizedQuery = normalized(query);
  const visibleServers = servers.filter((server) => serverMatches(server, normalizedQuery));
  return (
    <div className="portal-view">
      <ViewHeading index="04" title="Monitoring" description="Mesures renvoyées par les agents. Aucune valeur n’est interpolée ou simulée." trailing={<span className="live-stamp"><i aria-hidden="true" />{hasSnapshot ? "COLLECTE ACTIVE" : "EN ATTENTE"}</span>} />
      <div className="monitoring-grid">
        {visibleServers.map((server, index) => {
          const metrics = metricsById.get(server.id);
          const agentOnline = metrics?.agentOnline === true;
          const gpuConfigured = Boolean(server.hardware?.gpuModel || metrics?.gpuPercent !== null && metrics?.gpuPercent !== undefined);
          return (
            <article className="monitor-node" key={server.id}>
              <div className="monitor-node__heading"><span className="monitor-node__unit">{server.rackUnit ?? `U${String(index + 1).padStart(2, "0")}`}</span><div><h2>{server.name}</h2><p>{server.hardware?.os ?? "Système non renseigné"}</p></div><span className={`state-pill state-pill--${machineTone(metrics)}`}><i aria-hidden="true" />{agentLabel(metrics)}</span></div>
              <div className="monitor-node__gauges">
                <SegmentGauge label="CPU" value={agentOnline ? metrics.cpuPercent : null} displayValue={agentOnline ? formatPercent(metrics.cpuPercent).replace(" %", "") : "—"} />
                <SegmentGauge label="RAM" value={agentOnline ? memoryRatio(metrics) : null} displayValue={agentOnline ? `${formatGb(metrics.ramUsedGb)} / ${formatGb(metrics.ramTotalGb)} GB` : "— / —"} suffix="" />
                <SegmentGauge label="STOCKAGE" value={agentOnline ? metrics.diskPercent : null} displayValue={agentOnline ? formatPercent(metrics.diskPercent).replace(" %", "") : "—"} />
                {gpuConfigured && <SegmentGauge label="GPU" value={agentOnline ? metrics.gpuPercent : null} displayValue={agentOnline ? formatPercent(metrics.gpuPercent).replace(" %", "") : "—"} />}
                {gpuConfigured && <SegmentGauge label="VRAM" value={agentOnline ? vramRatio(metrics) : null} displayValue={agentOnline ? `${formatGb(metrics.vramUsedGb)} / ${formatGb(metrics.vramTotalGb)} GB` : "— / —"} suffix="" />}
              </div>
              <div className="monitor-node__readouts">
                <div><Thermometer aria-hidden="true" size={14} /><span>CPU TEMP.</span><strong>{formatTemperature(agentOnline ? metrics.cpuTemp : null)}</strong></div>
                {gpuConfigured && <div><Thermometer aria-hidden="true" size={14} /><span>GPU TEMP.</span><strong>{formatTemperature(agentOnline ? metrics.gpuTemp : null)}</strong></div>}
                <div><Clock3 aria-hidden="true" size={14} /><span>UPTIME</span><strong>{agentOnline ? metrics.uptime ?? "N/A" : "N/A"}</strong></div>
                <div><Activity aria-hidden="true" size={14} /><span>AGENT</span><strong>{agentLabel(metrics)}</strong></div>
              </div>
            </article>
          );
        })}
      </div>
      <p className="view-note"><Activity aria-hidden="true" size={14} />L’API actuelle ne fournit ni mesures réseau ni historique temporel ; aucun débit ou graphique historique n’est simulé.</p>
      {!hasSnapshot && <p className="view-note"><Activity aria-hidden="true" size={14} />Pas encore de relevé : les champs restent vides jusqu’à la réponse réelle des agents.</p>}
    </div>
  );
}

export function StorageSection({ servers, metricsById, query, hasSnapshot }: SharedViewProps): React.JSX.Element {
  const normalizedQuery = normalized(query);
  const visibleServers = servers.filter((server) => serverMatches(server, normalizedQuery));
  return (
    <div className="portal-view">
      <ViewHeading index="05" title="Stockage" description="État des mesures de disques exposées par les agents et capacité renseignée." trailing={<span className="mono view-counter">{visibleServers.length} NŒUDS</span>} />
      <div className="storage-grid">
        {visibleServers.map((server, index) => {
          const metrics = metricsById.get(server.id);
          const agentOnline = metrics?.agentOnline === true;
          return (
            <article className="storage-node" key={server.id}>
              <div className="storage-node__heading"><span>{server.rackUnit ?? `U${String(index + 1).padStart(2, "0")}`}</span><HardDrive aria-hidden="true" size={16} /></div>
              <h2>{server.name}</h2>
              <p className="storage-node__device">{server.hardware?.storage ?? "Périphérique non décrit dans le manifeste"}</p>
              <SegmentGauge label="UTILISATION RAPPORTÉE" value={agentOnline ? metrics.diskPercent : null} displayValue={agentOnline ? formatPercent(metrics.diskPercent).replace(" %", "") : "—"} />
              <div className="storage-node__foot"><span>{agentOnline ? "AGENT CONNECTÉ" : agentLabel(metrics)}</span><span>{hasSnapshot && agentOnline && metrics.diskPercent !== null ? "MESURE REÇUE" : "DONNÉE N/A"}</span></div>
            </article>
          );
        })}
      </div>
      <div className="storage-note"><Database aria-hidden="true" size={15} /><p><strong>Limite de la télémétrie actuelle</strong><span>L’API expose un pourcentage d’utilisation agrégé, pas le détail des volumes, leur capacité ou les montages individuels. Ces informations ne sont pas déduites du pourcentage.</span></p></div>
    </div>
  );
}

export function SettingsSection({ servers, hasSnapshot, refreshIntervalMs }: SharedViewProps & { refreshIntervalMs: number }): React.JSX.Element {
  return (
    <div className="portal-view">
      <ViewHeading index="06" title="Paramètres" description="Configuration opérationnelle en lecture seule. Les hôtes et URL restent côté serveur." />
      <div className="settings-layout">
        <section className="settings-panel"><PanelLabel>COLLECTE</PanelLabel><div className="settings-row"><span>INTERVALLE UI</span><strong>{(refreshIntervalMs / 1000).toFixed(1)} S · CONFIGURÉ</strong></div><div className="settings-row"><span>TIMEOUT AGENT</span><strong>1 500 MS</strong></div><div className="settings-row"><span>TIMEOUT SERVICE</span><strong>2 500 MS</strong></div><div className="settings-row"><span>DERNIER SNAPSHOT</span><strong>{hasSnapshot ? "REÇU" : "EN ATTENTE"}</strong></div></section>
        <section className="settings-panel"><PanelLabel>MANIFESTE RUNTIME</PanelLabel><div className="settings-manifest"><Settings2 aria-hidden="true" size={22} /><div><strong>Configuration privée</strong><p>Chargée au démarrage depuis le volume du portail. Les services, liens et détails réseau ne sont pas modifiables depuis l’interface.</p></div></div><div className="settings-row"><span>NŒUDS CONFIGURÉS</span><strong>{String(servers.length).padStart(2, "0")}</strong></div><div className="settings-row"><span>FICHIER</span><strong>config/servers.json · SERVEUR UNIQUEMENT</strong></div></section>
      </div>
      <p className="view-note"><AlertTriangle aria-hidden="true" size={14} />Aucun réglage local ou secret n’est envoyé au navigateur. Modifiez le manifeste privé sur l’hôte puis vérifiez la configuration Docker.</p>
    </div>
  );
}
