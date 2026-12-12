import assert from "node:assert/strict";
import test from "node:test";
import { classifyAgentFailure, getAgentStatusLabel, getInfrastructureState } from "../src/lib/agent-status.mjs";
import { createRefreshQueue, findServiceStatus, getServiceStateLabel, summarizeServiceAvailability } from "../src/lib/service-status.mjs";

test("keeps agent timeouts distinct from unreachable agents and bad responses", () => {
  const timeout = new Error("deadline exceeded");
  timeout.name = "TimeoutError";

  assert.equal(classifyAgentFailure(timeout), "timeout");
  assert.equal(classifyAgentFailure(new TypeError("network failure")), "unreachable");
  assert.equal(getAgentStatusLabel("unreachable"), "AGENT INJOIGNABLE");
  assert.equal(getAgentStatusLabel("timeout"), "DÉLAI AGENT DÉPASSÉ");
  assert.equal(getAgentStatusLabel("error"), "ERREUR AGENT");
  assert.equal(getAgentStatusLabel("online"), "AGENT CONNECTÉ");
  assert.equal(getAgentStatusLabel("partial"), "MESURES PARTIELLES");
  assert.equal(getAgentStatusLabel("unconfigured"), "AGENT NON CONFIGURÉ");
});

test("keeps infrastructure degraded when agents fail but services remain reachable", () => {
  assert.equal(getInfrastructureState({
    agentOnlineCount: 0,
    agentTotalCount: 3,
    hasPartialMetrics: false,
    serviceOnlineCount: 2,
    serviceTotalCount: 5,
  }), "degraded");
  assert.equal(getInfrastructureState({
    agentOnlineCount: 0,
    agentTotalCount: 3,
    hasPartialMetrics: false,
    serviceOnlineCount: 0,
    serviceTotalCount: 5,
  }), "offline");
});

test("matches a service result by both server and service identifiers", () => {
  const services = [
    { serverId: "server-a", serviceId: "immich", state: "timeout", latencyMs: null },
    { serverId: "server-b", serviceId: "immich", state: "online", latencyMs: 31 },
  ];

  assert.deepEqual(findServiceStatus(services, "server-b", "immich"), services[1]);
  assert.equal(findServiceStatus(services, "server-c", "immich"), undefined);
});

test("renders an unreceived service state as UNKNOWN, never ONLINE", () => {
  assert.equal(getServiceStateLabel(undefined), "UNKNOWN");
  assert.equal(getServiceStateLabel("online"), "ONLINE");
  assert.equal(getServiceStateLabel("timeout"), "TIMEOUT");
  assert.equal(getServiceStateLabel("offline"), "OFFLINE");
  assert.equal(getServiceStateLabel("error"), "ERROR");
});

test("summarizes online, offline, unavailable, and missing service probes independently", () => {
  const configured = ["online", "offline", "timeout", "error", "unknown", "missing"].map((serviceId) => ({ serverId: "u01", serviceId }));
  const results = [
    { serverId: "u01", serviceId: "online", state: "online", latencyMs: 21 },
    { serverId: "u01", serviceId: "offline", state: "offline", latencyMs: null },
    { serverId: "u01", serviceId: "timeout", state: "timeout", latencyMs: null },
    { serverId: "u01", serviceId: "error", state: "error", latencyMs: null },
    { serverId: "u01", serviceId: "unknown", state: "unknown", latencyMs: null },
  ];

  assert.deepEqual(summarizeServiceAvailability(configured, results, true), {
    online: 1,
    offline: 1,
    unavailable: 3,
    unknown: 2,
  });
  assert.deepEqual(summarizeServiceAvailability(configured, results, false), {
    online: 1,
    offline: 1,
    unavailable: 3,
    unknown: null,
  });
});

test("runs one trailing refresh when refresh requests arrive during an active poll", async () => {
  const releases = [];
  const states = ["timeout", "online"];
  let displayedState = "timeout";
  let calls = 0;
  const queue = createRefreshQueue(() => {
    calls += 1;
    const requestIndex = calls - 1;
    return new Promise((resolve) => releases.push(() => {
      displayedState = states[requestIndex] ?? "error";
      resolve();
    }));
  });

  const first = queue.enqueue();
  const second = queue.enqueue();
  const third = queue.enqueue();
  assert.equal(calls, 1);

  releases[0]?.();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls, 2);

  releases[1]?.();
  await Promise.all([first, second, third]);
  assert.equal(calls, 2);
  assert.equal(displayedState, "online");
});

test("does not run a queued refresh after pending work is cancelled", async () => {
  let release;
  let calls = 0;
  const queue = createRefreshQueue(() => {
    calls += 1;
    return new Promise((resolve) => { release = resolve; });
  });

  const first = queue.enqueue();
  const pending = queue.enqueue();
  queue.cancelPending();
  release?.();
  await Promise.all([first, pending]);

  assert.equal(calls, 1);
});
