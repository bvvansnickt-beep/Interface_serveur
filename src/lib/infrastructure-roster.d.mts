export interface InfrastructureRosterRow<TServer> {
  server: TServer;
  index: number;
  isSearchMatch: boolean;
}

export function createInfrastructureRoster<TServer extends { services: TService[] }, TService>(
  servers: readonly TServer[],
  query: string,
  matchesServer: (server: TServer, query: string) => boolean,
  matchesService: (server: TServer, service: TService, query: string) => boolean,
): InfrastructureRosterRow<TServer>[];
