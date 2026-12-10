"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MetricsApiResponse } from "@/types/homelab";
import { METRICS_REFRESH_INTERVAL_MS } from "@/lib/metrics-format";
import { createRefreshQueue } from "@/lib/service-status.mjs";
import type { RefreshQueue } from "@/lib/service-status.mjs";

interface MetricsPollingState {
  data: MetricsApiResponse | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useMetricsPolling(refreshIntervalMs: number = METRICS_REFRESH_INTERVAL_MS): MetricsPollingState {
  const [data, setData] = useState<MetricsApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const queueRef = useRef<RefreshQueue | null>(null);

  const performRefresh = useCallback(async (): Promise<void> => {
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    try {
      const response = await fetch("/api/metrics", {
        cache: "no-store",
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error("metrics_unavailable");
      const payload: unknown = await response.json();
      if (!payload || typeof payload !== "object" || !("machines" in payload) || !Array.isArray(payload.machines) || !("services" in payload) || !Array.isArray(payload.services) || !("updatedAt" in payload) || typeof payload.updatedAt !== "string") {
        throw new Error("invalid_metrics_payload");
      }
      setData(payload as MetricsApiResponse);
      setError(null);
    } catch (reason: unknown) {
      if (!(reason instanceof Error && reason.name === "AbortError")) {
        setError("TÉLÉMÉTRIE INDISPONIBLE · Les dernières mesures restent affichées.");
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }, []);

  if (queueRef.current === null) queueRef.current = createRefreshQueue(performRefresh);
  const refresh = useCallback((): Promise<void> => queueRef.current?.enqueue() ?? Promise.resolve(), []);

  useEffect(() => {
    let timer: number | null = null;
    let running = false;
    let disposed = false;

    const clearTimer = (): void => {
      if (timer !== null) window.clearTimeout(timer);
      timer = null;
    };

    const poll = async (): Promise<void> => {
      if (disposed || running) return;
      running = true;
      if (document.visibilityState === "visible") await refresh();
      running = false;
      if (!disposed) timer = window.setTimeout(() => void poll(), refreshIntervalMs);
    };

    const onVisibilityChange = (): void => {
      if (document.visibilityState !== "visible") return;
      clearTimer();
      if (!running) void poll();
    };

    void poll();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      disposed = true;
      clearTimer();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      queueRef.current?.cancelPending();
      controllerRef.current?.abort();
    };
  }, [refresh, refreshIntervalMs]);

  return { data, loading, error, refresh };
}
