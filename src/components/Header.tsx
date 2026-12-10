"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, Clock3, RefreshCw, Search, Server, Workflow } from "lucide-react";

type GlobalState = "online" | "degraded" | "offline" | "unknown";

interface HeaderProps {
  query: string;
  onQueryChange: (value: string) => void;
  onlineCount: number | null;
  totalCount: number;
  serviceOnlineCount: number | null;
  serviceTotalCount: number;
  globalState: GlobalState;
  refreshing: boolean;
  updatedAt: string | null;
  onRefresh: () => void;
}

const stateLabels: Record<GlobalState, string> = {
  online: "NOMINAL",
  degraded: "DÉGRADÉ",
  offline: "INDISPONIBLE",
  unknown: "EN ATTENTE",
};

export function Header(props: HeaderProps): React.JSX.Element {
  const searchRef = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState<Date | null>(null);
  const { onQueryChange } = props;

  useEffect(() => {
    const updateClock = (): void => setNow(new Date());
    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const target = event.target;
      const isEditing = target instanceof HTMLElement
        && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (event.key === "/" && !isEditing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape" && document.activeElement === searchRef.current) {
        onQueryChange("");
        searchRef.current?.blur();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onQueryChange]);

  const clockLabel = now
    ? new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(now)
    : "--:--:--";
  const updatedLabel = props.updatedAt
    ? new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(props.updatedAt))
    : "AUCUNE MESURE";

  return (
    <header className="system-bar" aria-label="Barre de contrôle système">
      <div className="system-brand">
        <span className="brand-mark" aria-hidden="true"><Activity size={17} strokeWidth={2.2} /></span>
        <span className="system-id__text">HOMELAB <i>{"//"}</i> CONTROL</span>
        <span className="brand-version">SYS 01</span>
      </div>
      <div className={"global-status global-status--" + props.globalState} role="status" aria-live="polite">
        <i className="status-lamp" aria-hidden="true" />
        <span className="global-status__label">GLOBAL STATUS</span>
        <strong>{stateLabels[props.globalState]}</strong>
      </div>
      <label className="system-search">
        <Search aria-hidden="true" size={15} />
        <span className="sr-only">Rechercher une machine, une unité ou un service</span>
        <input ref={searchRef} value={props.query} onChange={(event) => props.onQueryChange(event.target.value)} placeholder="RECHERCHER MACHINE / SERVICE" />
        <kbd>/</kbd>
      </label>
      <div className="system-actions">
        <div className="header-stat" aria-live="polite">
          <Server aria-hidden="true" size={14} />
          <span><strong>{props.onlineCount === null ? "--" : props.onlineCount.toString().padStart(2, "0")}/{props.totalCount.toString().padStart(2, "0")}</strong><small>AGENTS</small></span>
        </div>
        <div className="header-stat header-stat--services" aria-live="polite">
          <Workflow aria-hidden="true" size={14} />
          <span><strong>{props.serviceOnlineCount === null ? "--" : props.serviceOnlineCount.toString().padStart(2, "0")}/{props.serviceTotalCount.toString().padStart(2, "0")}</strong><small>SERVICES</small></span>
        </div>
        <div className="header-time">
          <Clock3 aria-hidden="true" size={13} />
          <span><time>{clockLabel}</time><small>LOCAL · SYNC {updatedLabel}</small></span>
        </div>
        <button type="button" className="refresh-button" onClick={props.onRefresh} disabled={props.refreshing} aria-label="Rafraîchir la télémétrie">
          <RefreshCw aria-hidden="true" size={15} className={props.refreshing ? "refresh-spin" : ""} />
        </button>
      </div>
    </header>
  );
}
