# 07 · Supervision et télémétrie

## Data path

1. `Portal` in `src/components/Portal.tsx` calls `useMetricsPolling`.
2. The hook requests same-origin `GET /api/metrics` with `cache: no-store`; it polls every five seconds by default, pauses while hidden and coalesces queued manual refreshes.
3. `src/app/api/metrics/route.ts` reads the runtime server manifest, collects each agent via `fetchMachineMetrics` and probes each configured service via `checkServer`.
4. `src/lib/telemetry.ts` validates payload fields and normalizes missing/invalid numeric readings to `null`. Agent requests are capped at 1,500 ms. Service probes are capped at 2,500 ms.
5. API results contain machine IDs, agent state and measurements, plus service results keyed by `serverId` and `serviceId`. They do not include agent URLs or raw network errors.
6. `Portal` maps machine data by exact `machineId`. `RackUnit` looks up services by matching the configured server ID; `ServiceTile` displays the matching state and latency. Each service tile opens its configured URL.

## Agent measurements

The Linux script reads CPU deltas, RAM, accessible CPU sensors, uptime and configured filesystems; NVIDIA GPU metrics are optional and queried with a short timeout. Windows uses native APIs for CPU, RAM, primary system disk and uptime; NVIDIA metrics come from `nvidia-smi`. Windows CPU temperature is deliberately `null`. Linux CPU temperature is `null` if no supported sensor is exposed or readable. CPU may be `null` during the first sampling interval because the agent needs two samples.

Measurements remain nullable end to end. `partial` means the agent answered, but at least one required reading is missing (including GPU fields on a host configured with a GPU). It does not mean the agent is offline.

## Independent states

| Signal | Meaning |
|---|---|
| Agent `online` | The agent answered with the required readings |
| Agent `partial` | The agent answered; some readings are unavailable |
| Agent `timeout` | No response within the agent request deadline |
| Agent `unreachable` | Network/fetch failure or the agent explicitly reports offline |
| Agent `error` | Invalid HTTP status or malformed agent payload |
| Agent `unconfigured` | No agent URL exists in the runtime manifest |
| Service `online` | Its own configured HTTP probe succeeded |
| Service `offline`, `timeout`, `error` | Its own probe failed in the corresponding way |

Agent failure never changes a separate service's result. Service success does not prove its machine's agent is healthy. These API signals do not claim ICMP or host power state.

## Snapshot freshness

`updatedAt` is set by the API when it finishes producing the snapshot. The client replaces its displayed snapshot only after a valid response. If polling fails, it retains the last valid data and shows an alert. The header displays the API timestamp. Agent sensor samples can be older than that collection timestamp, according to how each agent samples internally.
