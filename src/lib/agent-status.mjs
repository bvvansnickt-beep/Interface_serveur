export function classifyAgentFailure(error) {
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) return "timeout";
  return "offline";
}

export function getAgentStatusLabel(status) {
  if (status === "timeout") return "DÉLAI AGENT DÉPASSÉ";
  if (status === "error") return "ERREUR AGENT";
  return "AGENT INJOIGNABLE";
}
