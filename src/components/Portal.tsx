"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Boxes, CircleHelp, LoaderCircle } from "lucide-react";
import { Header } from "@/components/Header";
import { ServerSection } from "@/components/ServerSection";
import { matchesCategoryFilter } from "@/lib/categories";
import type { PortalHealthResponse, ServerConfig, ServerHealthResult } from "@/types/homelab";

interface PortalProps {
  servers: ServerConfig[];
  refreshIntervalMs: number;
}

export function Portal({ servers, refreshIntervalMs }: PortalProps): React.JSX.Element {
  const [health, setHealth] = useState<PortalHealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);

  const refresh = useCallback(async (signal?: AbortSignal): Promise<void> => {
    setLoading(true);
    try {
      const response = await fetch("/api/health", { cache: "no-store", signal });
      if (!response.ok) throw new Error("La vérification du portail est momentanément indisponible.");
      const result: PortalHealthResponse = await response.json() as PortalHealthResponse;
      setHealth(result);
      setLastChecked(new Date(result.checkedAt));
      setError(null);
    } catch (reason: unknown) {
      if (reason instanceof Error && reason.name === "AbortError") return;
      setError("Impossible de récupérer l'état des services. Vous pouvez réessayer.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    const timer = window.setInterval(() => void refresh(controller.signal), Math.max(5000, refreshIntervalMs));
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [refresh, refreshIntervalMs]);

  const healthByServer = useMemo(() => new Map<string, ServerHealthResult>(health?.servers.map((server) => [server.serverId, server]) ?? []), [health]);
  const totalServices = servers.reduce((sum, server) => sum + server.services.length, 0);

  return (
    <main className="mx-auto min-h-screen w-full max-w-[1600px] px-4 py-8 sm:px-7 sm:py-10 lg:px-10">
      <Header servers={servers} health={health} loading={loading} lastChecked={lastChecked} query={query} onQueryChange={setQuery} category={category} onCategoryChange={setCategory} onRefresh={() => void refresh()} />
      {error && <div role="alert" className="mb-6 flex items-center gap-3 rounded-xl border border-amber-900/70 bg-amber-950/30 px-4 py-3 text-sm text-amber-200"><AlertTriangle aria-hidden="true" size={17} />{error}</div>}
      <div className="space-y-10">
        {servers.map((server) => <ServerSection key={server.id} server={server} health={healthByServer.get(server.id)} search={query} category={category} />)}
      </div>
      {query.trim() && !servers.some((server) => server.services.some((service) => [service.name, service.description, service.category, server.name, server.description].some((value) => value.toLocaleLowerCase("fr").includes(query.trim().toLocaleLowerCase("fr"))) && matchesCategoryFilter(category, service.category))) && (
        <div className="mt-12 rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-12 text-center">
          <Boxes aria-hidden="true" className="mx-auto text-slate-600" size={30} />
          <h2 className="mt-4 font-medium text-slate-200">Aucun service trouvé</h2>
          <p className="mt-1 text-sm text-slate-500">Essayez un autre nom, une description ou une catégorie.</p>
        </div>
      )}
      {loading && !health && <div className="sr-only" role="status"><LoaderCircle aria-hidden="true" /> Vérification des {totalServices} services en cours.</div>}
      <footer className="mt-14 flex flex-col items-center justify-between gap-2 border-t border-slate-900 pt-5 text-[11px] text-slate-600 sm:flex-row">
        <span>Homelab Portal <span className="text-slate-700">·</span> Accès privé via Tailscale</span>
        <span className="inline-flex items-center gap-1.5"><CircleHelp aria-hidden="true" size={12} /> Les services sont vérifiés côté serveur toutes les 30 secondes.</span>
      </footer>
    </main>
  );
}
