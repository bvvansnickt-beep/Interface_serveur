"use client";

import { useEffect, useRef } from "react";
import { LoaderCircle, Search } from "lucide-react";
import { ImageLogo } from "@/components/ImageLogo";

interface HeaderProps {
  query: string;
  onQueryChange: (value: string) => void;
  onlineCount: number;
  totalCount: number;
  refreshing: boolean;
  updatedAt: string | null;
  onRefresh: () => void;
}

export function Header(props: HeaderProps): React.JSX.Element {
  const searchRef = useRef<HTMLInputElement>(null);
  const { onQueryChange } = props;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const target = event.target;
      const isEditing = target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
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

  const timeLabel = props.updatedAt
    ? new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(props.updatedAt))
    : "--:--:--";

  return (
    <header className="system-bar" aria-label="Barre système Homelab Portal">
      <div className="system-id">
        <ImageLogo reference="tailscale-light" label="Tailscale" className="system-logo" />
        <span className="system-id__text">LAB <i>{"//"}</i> TAIL9E8FB6</span>
        <span className={`led led--${props.onlineCount > 0 ? "online" : props.updatedAt ? "offline" : "unknown"}`} aria-hidden="true" />
        <span className="sr-only">{props.onlineCount > 0 ? "Réseau avec au moins une unité en ligne" : props.updatedAt ? "Aucune unité en ligne" : "État réseau inconnu"}</span>
      </div>
      <label className="system-search">
        <Search aria-hidden="true" size={15} />
        <span className="sr-only">Rechercher une machine, une unité ou un service</span>
        <input ref={searchRef} value={props.query} onChange={(event) => props.onQueryChange(event.target.value)} placeholder="SEARCH UNIT / SERVICE" />
        <kbd>/</kbd>
      </label>
      <div className="system-actions">
        <div className="online-counter" aria-live="polite"><strong>{String(props.onlineCount).padStart(2, "0")} / {String(props.totalCount).padStart(2, "0")}</strong><span>ONLINE</span></div>
        <button type="button" className="refresh-button" onClick={props.onRefresh} disabled={props.refreshing} aria-label="Rafraîchir la télémétrie maintenant">
          <LoaderCircle aria-hidden="true" size={16} className={props.refreshing ? "refresh-spin" : ""} /><span className="sr-only">Rafraîchir</span>
        </button>
        <div className="updated-at"><span>LAST SYNC</span><time dateTime={props.updatedAt ?? undefined}>{timeLabel}</time></div>
      </div>
    </header>
  );
}
