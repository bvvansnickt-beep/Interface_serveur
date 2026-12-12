import type { ServiceAvailabilityResult } from "../types/homelab";

export declare const UNASSIGNED_SERVER_ID: "__unassigned__";

export interface RefreshQueue {
  enqueue(): Promise<void>;
  cancelPending(): void;
}

export declare function findServiceStatus(
  services: readonly ServiceAvailabilityResult[],
  serverId: string,
  serviceId: string,
): ServiceAvailabilityResult | undefined;

export declare function getServiceStateLabel(state: string | undefined): string;

export interface ServiceAvailabilitySummary {
  online: number;
  offline: number;
  unavailable: number;
  unknown: number | null;
}

export declare function summarizeServiceAvailability(
  configuredServices: readonly Pick<ServiceAvailabilityResult, "serverId" | "serviceId">[],
  services: readonly ServiceAvailabilityResult[],
  hasSnapshot: boolean,
): ServiceAvailabilitySummary;

export declare function createRefreshQueue(refresh: () => Promise<void>): RefreshQueue;
