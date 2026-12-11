# 09 · Diagnostic et dépannage

Run checks from the portal host or the actual container network context. A successful test from another computer does not establish that the portal can reach the same endpoint. Redact private addresses and response bodies before sharing command output.

| Symptom | Checks | Interpretation / next step |
|---|---|---|
| Agent timeout | `systemctl status homelab-metrics`; `ss -lnt`; from portal runtime, request configured `/health` | Check agent process, bind interface, route, firewall and whether Docker uses bridge or host networking. Do not infer machine power state from an agent timeout. |
| Agent returns `partial` | Request `/metrics` locally and inspect which fields are null | Check sensor permissions, mount paths and `nvidia-smi`. Preserve genuinely unavailable fields as null. |
| Service shows timeout while host agent is online | Probe the exact configured service URL from the portal runtime; inspect service container/unit and redirects | Agent and service probes are independent. Check DNS, port, HTTP behavior and probe timeout; do not rewrite timeout as online. |
| Service is online while agent is unavailable | Check that service separately, then test the agent endpoint from the same portal network namespace | A service can remain healthy while its host agent is stopped or blocked. |
| Windows disk reading missing | On Windows, check the system drive and inspect `GetDiskFreeSpaceExW` access/errors; request local agent metrics | The agent measures the Windows system drive. Confirm the active script version and task account if local and portal payloads differ. |
| Windows uptime is missing or zero | Query local `/metrics`; compare `GetTickCount64` output with the portal result | Verify the actual running process/script and restart an outdated process only after identifying its path and owner. |
| Linux storage missing | `findmnt`; `df -hT`; inspect `HOMELAB_DISK_PATHS` and permissions | Agent path list must match mounted filesystems. Missing/unreadable paths are omitted, not converted to fabricated values. |
| Portal returns API error | `docker compose ps`; `docker compose logs --tail 100 homelab-portal`; `docker compose config` | Validate the runtime JSON and volume mount. Avoid sharing raw config or unredacted logs. |
| Values appear stale | Compare `updatedAt`, browser Network response and agent payload timestamps/behavior | The UI keeps the last valid snapshot after API failure. Check browser polling, API response freshness and overlapping deployment versions. |

Useful safe checks from the repository root:

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
docker compose config
```

For Windows, inspect the scheduled task and running Python command locally (for example `Get-ScheduledTask` and `Get-CimInstance Win32_Process`) and keep command lines private if they contain user paths or arguments. This repository cannot identify which process is active on a remote Windows machine.
