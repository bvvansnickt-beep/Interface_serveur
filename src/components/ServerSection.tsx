import { Check, Copy, Server as ServerIcon } from "lucide-react";
import { useState } from "react";
import { ServiceCard } from "@/components/ServiceCard";
import { matchesCategoryFilter } from "@/lib/categories";
import type { ServerConfig, ServerHealthResult } from "@/types/homelab";

interface ServerSectionProps {
  server: ServerConfig;
  health?: ServerHealthResult;
  search: string;
  category: string | null;
}

export function ServerSection({ server, health, search, category }: ServerSectionProps): React.JSX.Element | null {
  const [copied, setCopied] = useState(false);
  const matchingServices = server.services.filter((service) => {
    const matchesCategory = matchesCategoryFilter(category, service.category);
    const needle = search.trim().toLocaleLowerCase("fr");
    const matchesSearch = !needle || [service.name, service.description, service.category, server.name, server.description]
      .some((value) => value.toLocaleLowerCase("fr").includes(needle));
    return matchesCategory && matchesSearch;
  });
  if (matchingServices.length === 0) return null;
  const serverOnline = health?.state === "online";

  async function copyAddress(): Promise<void> {
    try {
      await navigator.clipboard.writeText(server.host);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section aria-labelledby={`server-${server.id}`} className="animate-fade-in">
      <div className="mb-4 flex flex-col gap-3 border-b border-slate-800/80 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-slate-800 bg-slate-900 text-cyan-300"><ServerIcon aria-hidden="true" size={16} /></span>
            <h2 id={`server-${server.id}`} className="text-lg font-semibold tracking-tight text-slate-100">{server.name}</h2>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${serverOnline ? "border-emerald-900/80 bg-emerald-950/50 text-emerald-300" : health ? "border-rose-900/80 bg-rose-950/40 text-rose-300" : "border-slate-700 bg-slate-900 text-slate-400"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${serverOnline ? "bg-emerald-400" : health ? "bg-rose-400" : "bg-slate-500"}`} />
              {serverOnline ? "En ligne" : health ? "Hors ligne" : "En attente"}
            </span>
          </div>
          <p className="ml-10 mt-1.5 max-w-3xl text-sm text-slate-500">{server.description}</p>
        </div>
        <button type="button" onClick={copyAddress} className="inline-flex w-fit items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 font-mono text-xs text-slate-400 transition hover:border-slate-700 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400" aria-label={`Copier l'adresse Tailscale ${server.host}`}>
          {server.host} {copied ? <Check aria-hidden="true" size={14} className="text-emerald-400" /> : <Copy aria-hidden="true" size={14} />}
          <span className="sr-only">{copied ? "Copié" : "Copier l'adresse"}</span>
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {matchingServices.map((service) => (
          <ServiceCard key={service.id} service={service} health={health?.services.find((result) => result.serviceId === service.id)} />
        ))}
      </div>
    </section>
  );
}
