"use client";

import { ArrowUpRight, AppWindow, Gamepad2, Globe, Images, PanelsTopLeft } from "lucide-react";
import { ImageLogo } from "@/components/ImageLogo";
import { getLatencyColor, getServiceStateLabel } from "@/lib/metrics-format";
import type { ServiceAvailabilityResult, ServiceConfig } from "@/types/homelab";

interface ServiceTileProps {
  service: ServiceConfig;
  serverName?: string;
  status?: ServiceAvailabilityResult;
}

const serviceLogos: Record<string, string> = {
  casaos: "casaos-light",
  downtify: "downtify-light",
  romm: "romm-light",
  immich: "immich-light",
  navidrome: "navidrome-light",
  nextcloud: "nextcloud-light",
  jellyfin: "jellyfin-light",
  "adguard-home": "adguard-home-light",
  vaultwarden: "vaultwarden-light",
};

function fallbackFor(service: ServiceConfig): typeof AppWindow {
  if (service.id === "casaos") return PanelsTopLeft;
  if (service.id === "romm") return Gamepad2;
  if (service.id === "nuit-info") return Globe;
  if (service.id === "immich") return Images;
  return AppWindow;
}

export function ServiceTile({ service, serverName, status }: ServiceTileProps): React.JSX.Element {
  const online = status?.state === "online";
  const latencyTone = getLatencyColor(status?.latencyMs ?? null, status?.state);
  const indicatorTone = online ? "online" : status && status.state !== "unknown" ? "offline" : "unknown";
  const tileContent = (
    <>
      <ImageLogo reference={serviceLogos[service.id] ?? null} label={service.name} Fallback={fallbackFor(service)} className="service-tile__logo" />
      <span className="service-tile__main">
        <strong className="service-tile__name">{service.name}</strong>
        <small className="service-tile__description">{service.description}</small>
      </span>
      <span className="service-tile__category">{service.category} · {serverName ?? "HÔTE À IDENTIFIER"}</span>
      <span className="service-tile__state"><i className={"mini-led mini-led--" + indicatorTone} aria-hidden="true" />{getServiceStateLabel(status?.state)}</span>
      <span className={"service-tile__latency tone-" + latencyTone}>{online && status?.latencyMs !== null && status?.latencyMs !== undefined ? Math.round(status.latencyMs).toString().padStart(3, "0") + " ms" : status?.state === "timeout" ? "TIMEOUT" : status?.state === "offline" ? "OFFLINE" : "— ms"}</span>
    </>
  );
  if (!service.url) return <div className="service-tile service-tile--unassigned" role="group" aria-label={`${service.name} · hôte et URL non confirmés`} title={service.category + " · " + service.description}>{tileContent}</div>;
  return <a className="service-tile" href={service.url} target="_blank" rel="noopener noreferrer" aria-label={"Ouvrir " + service.name + " dans un nouvel onglet"} title={service.category + " · " + service.description}>{tileContent}<ArrowUpRight aria-hidden="true" size={14} className="service-tile__open" /></a>;
}
