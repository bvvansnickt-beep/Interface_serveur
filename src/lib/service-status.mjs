export const UNASSIGNED_SERVER_ID = "__unassigned__";

export function findServiceStatus(services, serverId, serviceId) {
  return services.find((service) => service.serverId === serverId && service.serviceId === serviceId);
}

export function getServiceStateLabel(state) {
  if (state === "online") return "ONLINE";
  if (state === "timeout") return "TIMEOUT";
  if (state === "offline") return "OFFLINE";
  if (state === "error") return "ERROR";
  return "UNKNOWN";
}

export function summarizeServiceAvailability(configuredServices, services, hasSnapshot) {
  const summary = { online: 0, offline: 0, unavailable: 0, unknown: 0 };
  for (const configured of configuredServices) {
    const result = findServiceStatus(services, configured.serverId, configured.serviceId);
    if (!result) {
      if (hasSnapshot) summary.unknown += 1;
      continue;
    }
    if (result.state === "unknown") {
      summary.unknown += 1;
      continue;
    }
    if (result.state === "online") summary.online += 1;
    else summary.unavailable += 1;
    if (result.state === "offline") summary.offline += 1;
  }
  return { ...summary, unknown: hasSnapshot ? summary.unknown : null };
}

export function createRefreshQueue(refresh) {
  let active = false;
  let requested = false;
  let waiters = [];

  const drain = async () => {
    active = true;
    try {
      while (requested) {
        requested = false;
        await refresh();
      }
    } finally {
      active = false;
      const completed = waiters;
      waiters = [];
      completed.forEach((resolve) => resolve());
      if (requested) void drain();
    }
  };

  return {
    enqueue() {
      requested = true;
      const completion = new Promise((resolve) => waiters.push(resolve));
      if (!active) void drain();
      return completion;
    },
    cancelPending() {
      requested = false;
    },
  };
}
