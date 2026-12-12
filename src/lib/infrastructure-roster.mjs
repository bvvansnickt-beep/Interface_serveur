export function createInfrastructureRoster(servers, query, matchesServer, matchesService) {
  return servers.map((server, index) => ({
    server,
    index,
    isSearchMatch: !query || matchesServer(server, query)
      || server.services.some((service) => matchesService(server, service, query)),
  }));
}
