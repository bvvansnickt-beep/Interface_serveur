export declare function classifyAgentFailure(error: unknown): "timeout" | "unreachable";
export declare function getAgentStatusLabel(status: "online" | "partial" | "unreachable" | "timeout" | "error" | "unconfigured"): string;
export declare function getInfrastructureState(input: {
  agentOnlineCount: number;
  agentTotalCount: number;
  hasPartialMetrics: boolean;
  serviceOnlineCount: number;
  serviceTotalCount: number;
}): "online" | "degraded" | "offline";
