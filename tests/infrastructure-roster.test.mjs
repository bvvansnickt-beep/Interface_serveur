import assert from "node:assert/strict";
import test from "node:test";
import { createInfrastructureRoster } from "../src/lib/infrastructure-roster.mjs";

const matchesServer = (server, query) => server.name.toLowerCase().includes(query);
const matchesService = (_server, service, query) => service.name.toLowerCase().includes(query);

test("keeps every configured rack unit visible when a search matches only one host", () => {
  const servers = [
    { id: "u01", name: "Debian CasaOS", services: [{ name: "RomM" }] },
    { id: "u02", name: "HP ProDesk", services: [{ name: "Immich" }] },
    { id: "u03", name: "Windows Workstation", services: [] },
  ];

  const roster = createInfrastructureRoster(servers, "prodesk", matchesServer, matchesService);

  assert.deepEqual(roster.map(({ server, isSearchMatch }) => [server.id, isSearchMatch]), [
    ["u01", false],
    ["u02", true],
    ["u03", false],
  ]);
});

test("keeps a machine without services visible when the search matches a hosted service elsewhere", () => {
  const servers = [
    { id: "u01", name: "Debian CasaOS", services: [{ name: "RomM" }] },
    { id: "u02", name: "HP ProDesk", services: [{ name: "Immich" }] },
    { id: "u03", name: "Windows Workstation", services: [] },
  ];

  const roster = createInfrastructureRoster(servers, "immich", matchesServer, matchesService);

  assert.deepEqual(roster.map(({ server, isSearchMatch }) => [server.id, isSearchMatch]), [
    ["u01", false],
    ["u02", true],
    ["u03", false],
  ]);
});
