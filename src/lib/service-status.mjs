export function findServiceStatus(services, serverId, serviceId) {
  return services.find((service) => service.serverId === serverId && service.serviceId === serviceId);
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
