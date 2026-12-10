export function classifyAgentFailure(error) {
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) return "timeout";
  return "unreachable";
}

export function getAgentStatusLabel(status) {
  if (status === "timeout") return "DÉLAI AGENT DÉPASSÉ";
  if (status === "error") return "ERREUR AGENT";
  return "AGENT INJOIGNABLE";
}

export function getInfrastructureState({ agentOnlineCount, agentTotalCount, hasPartialMetrics, serviceOnlineCount, serviceTotalCount }) {
  if (agentOnlineCount === 0 && serviceOnlineCount === 0) return "offline";
  if (agentOnlineCount === agentTotalCount && !hasPartialMetrics && serviceOnlineCount === serviceTotalCount) return "online";
  return "degraded";
}
