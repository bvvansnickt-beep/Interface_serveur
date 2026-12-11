import type { ServiceAvailabilityResult } from "../types/homelab";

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

export declare function createRefreshQueue(refresh: () => Promise<void>): RefreshQueue;
