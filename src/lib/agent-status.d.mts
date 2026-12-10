export declare function classifyAgentFailure(error: unknown): "timeout" | "offline";
export declare function getAgentStatusLabel(status: "offline" | "timeout" | "error"): string;
