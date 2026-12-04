import { ArrowUpRight, Clock3 } from "lucide-react";
import { getServiceIcon } from "@/components/icons";
import type { ServiceConfig, ServiceHealthResult } from "@/types/homelab";

interface ServiceCardProps {
  service: ServiceConfig;
  health?: ServiceHealthResult;
}

function statusPresentation(state: ServiceHealthResult["state"] | undefined): { label: string; color: string; dot: string } {
  if (state === "online") return { label: "En ligne", color: "text-emerald-300", dot: "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]" };
  if (state === "offline") return { label: "Hors ligne", color: "text-rose-300", dot: "bg-rose-400" };
  if (state === "timeout") return { label: "Délai dépassé", color: "text-amber-300", dot: "bg-amber-400" };
  if (state === "error") return { label: "Erreur", color: "text-rose-300", dot: "bg-rose-400" };
  return { label: "Vérification…", color: "text-slate-400", dot: "bg-slate-500" };
}

function getPort(url: string): string {
  try {
    const parsed = new URL(url);
    const port = parsed.port || (parsed.protocol === "https:" ? "443" : "80");
    return `:${port}`;
  } catch {
    return "";
  }
}

export function ServiceCard({ service, health }: ServiceCardProps): React.JSX.Element {
  const Icon = getServiceIcon(service.icon);
  const status = statusPresentation(health?.state);
  return (
    <a
      href={service.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${service.name} — ${service.description}, ouvrir dans un nouvel onglet`}
      className="group relative flex min-h-56 flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 shadow-lg shadow-black/10 backdrop-blur transition duration-300 hover:-translate-y-1 hover:border-cyan-800/70 hover:bg-slate-900 hover:shadow-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
    >
      <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-cyan-400/0 blur-3xl transition group-hover:bg-cyan-400/10" />
      <div className="relative flex items-start justify-between">
        <div className="grid h-12 w-12 place-items-center rounded-xl border border-slate-700/80 bg-slate-800/80 text-cyan-300 transition group-hover:border-cyan-800 group-hover:bg-cyan-950/60">
          <Icon aria-hidden="true" size={23} strokeWidth={1.8} />
        </div>
        <ArrowUpRight aria-hidden="true" className="text-slate-600 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-cyan-300" size={18} />
      </div>
      <div className="relative mt-5 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold tracking-tight text-slate-100">{service.name}</h3>
          <span className="rounded-md border border-slate-700/80 bg-slate-950/60 px-2 py-1 font-mono text-[10px] text-slate-400">{getPort(service.url)}</span>
        </div>
        <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-slate-400">{service.description}</p>
      </div>
      <div className="relative mt-4 flex items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
        <span className="max-w-[60%] truncate rounded-full bg-slate-800/70 px-2.5 py-1 text-[11px] text-slate-400">{service.category}</span>
        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs ${status.color}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${status.dot} ${health?.state === "online" ? "animate-pulse" : ""}`} />
          {status.label}
        </span>
      </div>
      {health?.latencyMs !== null && health?.latencyMs !== undefined && (
        <span className="sr-only"><Clock3 aria-hidden="true" size={12} /> Latence : {health.latencyMs} ms</span>
      )}
      {health?.latencyMs !== null && health?.latencyMs !== undefined && (
        <span aria-label={`Latence ${health.latencyMs} millisecondes`} className="absolute right-5 top-[8.75rem] inline-flex items-center gap-1 text-[10px] text-slate-500">
          <Clock3 aria-hidden="true" size={11} /> {health.latencyMs} ms
        </span>
      )}
    </a>
  );
}
