"use client";

import { useEffect, useMemo, useRef } from "react";
import { Activity, CircleHelp, Command, LoaderCircle, Search, Wifi } from "lucide-react";
import { getCategoryFilters } from "@/lib/categories";
import type { PortalHealthResponse, ServerConfig } from "@/types/homelab";

interface HeaderProps {
  servers: ServerConfig[];
  health: PortalHealthResponse | null;
  loading: boolean;
  lastChecked: Date | null;
  query: string;
  onQueryChange: (value: string) => void;
  category: string | null;
  onCategoryChange: (value: string | null) => void;
  onRefresh: () => void;
}

export function Header(props: HeaderProps): React.JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null);
  const configuredCategories = useMemo(() => new Set(props.servers.flatMap((server) => server.services.map((service) => service.category))), [props.servers]);
  const visibleFilters = getCategoryFilters(configuredCategories);
  const networkReachable = (props.health?.stats.serversOnline ?? 0) > 0;
  const networkLabel = props.health ? (networkReachable ? "Tailscale accessible" : "Aucun serveur joignable") : "Réseau privé · Tailscale";

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const target = event.target;
      const editable = target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (event.key === "/" && !editable && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        inputRef.current?.focus();
      }
      if (event.key === "Escape" && document.activeElement === inputRef.current) {
        props.onQueryChange("");
        inputRef.current?.blur();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [props]);

  const checkedLabel = props.lastChecked
    ? new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(props.lastChecked)
    : "En attente";

  return (
    <header className="mb-10">
      <div className="flex flex-col justify-between gap-7 lg:flex-row lg:items-start">
        <div>
          <div className={`mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${!props.health ? "border-cyan-900/60 bg-cyan-950/40 text-cyan-200" : networkReachable ? "border-emerald-900/70 bg-emerald-950/40 text-emerald-200" : "border-amber-900/70 bg-amber-950/30 text-amber-200"}`}>
            <Wifi aria-hidden="true" size={14} /> {networkLabel} <span className={`h-1 w-1 rounded-full ${!props.health ? "bg-cyan-400" : networkReachable ? "bg-emerald-400" : "bg-amber-400"}`} />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Homelab <span className="text-cyan-300">Portal</span></h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">Tous vos services auto-hébergés, réunis dans un espace privé et accessible en un clic.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:min-w-[27rem]">
          <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-4 backdrop-blur">
            <div className="flex items-center gap-2 text-xs text-slate-500"><Activity aria-hidden="true" size={14} /> Serveurs en ligne</div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-100">{props.health?.stats.serversOnline ?? "—"}<span className="text-base font-normal text-slate-500"> / {props.health?.stats.serversTotal ?? props.servers.length}</span></p>
          </div>
          <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-4 backdrop-blur">
            <div className="flex items-center gap-2 text-xs text-slate-500"><Wifi aria-hidden="true" size={14} /> Services actifs</div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-100">{props.health?.stats.servicesOnline ?? "—"}<span className="text-base font-normal text-slate-500"> / {props.health?.stats.servicesTotal ?? props.servers.reduce((sum, server) => sum + server.services.length, 0)}</span></p>
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-3 xl:flex-row xl:items-center">
        <label className="relative min-w-0 flex-1">
          <Search aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={17} />
          <span className="sr-only">Rechercher un service</span>
          <input ref={inputRef} value={props.query} onChange={(event) => props.onQueryChange(event.target.value)} placeholder="Rechercher un service, une catégorie…" className="h-12 w-full rounded-xl border border-slate-800 bg-slate-900/70 pl-11 pr-20 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-800 focus:ring-2 focus:ring-cyan-500/10" />
          <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded-md border border-slate-700/80 bg-slate-950/70 px-2 py-1 text-[10px] text-slate-500"><Command aria-hidden="true" size={11} /> /</span>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => props.onCategoryChange(null)} aria-pressed={props.category === null} className={`rounded-lg px-3 py-2 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${props.category === null ? "bg-cyan-400/10 text-cyan-200 ring-1 ring-cyan-800/70" : "border border-slate-800 text-slate-400 hover:bg-slate-900 hover:text-slate-200"}`}>Toutes</button>
          {visibleFilters.map((group) => {
            const active = props.category === group.label;
            return <button key={group.label} type="button" onClick={() => props.onCategoryChange(active ? null : group.label)} aria-pressed={active} className={`rounded-lg px-3 py-2 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${active ? "bg-cyan-400/10 text-cyan-200 ring-1 ring-cyan-800/70" : "border border-slate-800 text-slate-400 hover:bg-slate-900 hover:text-slate-200"}`}>{group.label}</button>;
          })}
        </div>
        <div className="flex items-center justify-between gap-3 xl:justify-end">
          <div className="flex items-center gap-1.5 whitespace-nowrap text-[11px] text-slate-500"><span className="hidden sm:inline">Vérifié</span> {checkedLabel}</div>
          <button type="button" onClick={props.onRefresh} disabled={props.loading} aria-label="Rafraîchir l'état des services" className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">
            <LoaderCircle aria-hidden="true" size={15} className={props.loading ? "animate-spin text-cyan-300" : ""} /> Actualiser
          </button>
        </div>
      </div>
      <p className="sr-only"><CircleHelp aria-hidden="true" /> Appuyez sur la barre oblique pour ouvrir la recherche, Échap pour l&apos;effacer.</p>
    </header>
  );
}
