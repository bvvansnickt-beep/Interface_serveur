# 01 · Architecture

## System overview

Homelab Portal runs as a Next.js App Router application. Its configuration loader reads `config/servers.json` at runtime (or `CONFIG_PATH`), rather than importing host data into a browser bundle or Docker build. The checked-in `config/servers.example.json` is a schema example only.

```mermaid
flowchart TB
  Browser[Browser] -->|GET /api/metrics, same origin| Web[Next.js portal]
  Web --> Config[Runtime server manifest]
  Web -->|bounded request| Linux1[U01 Linux agent]
  Web -->|bounded request| Linux2[U02 Linux agent]
  Web -->|bounded HTTP probe| Services[Configured web services]
  Web -->|bounded request| Windows[U03 Windows agent]
  Linux1 & Linux2 & Windows -->|normalized metrics| Web
  Services -->|availability and latency| Web
```

The portal makes agent and service requests on the server side only. `/api/metrics` collects agents and service probes independently and returns a bounded status, nullable measurements and an `updatedAt` timestamp. `/api/health` is a service-health route. A failed agent does not make a service unavailable; an accessible service does not prove its host agent is working.

## Repository map

- `src/app`: page and API routes.
- `src/components`: six client-side portal views, rack, header, gauges, navigation and reusable service tiles.
- `src/lib`: runtime configuration, health checks, metric normalization and polling.
- `src/types`: shared API and configuration contracts.
- `scripts`: Linux and Windows agents plus Linux service unit and Python tests.
- `config/servers.example.json`: non-private runtime-config example.
- `docker-compose.yml`, `Dockerfile`: container deployment.

The local runtime manifest currently defines U01 (Debian/CasaOS), U02 (Debian/Docker) and U03 (Windows). The navigation separates overview, rack infrastructure, services, monitoring, storage and read-only settings without adding another configuration source. The overview keeps agent and service states separate and can open a filtered rack faceplate for a node. Service cards are reused in the rack and catalogue; the catalogue groups them by host and configured category. Service membership is listed in the [catalogue](04-services-auto-heberges.md); live state must be read from `/api/metrics`.

## Freshness and failure behavior

The browser polls the same-origin API every five seconds by default. Overlapping refreshes are queued/coalesced, polling pauses while the tab is hidden, and the previous valid snapshot remains visible when a later request fails. The timestamp is the API collection timestamp, not a claim that every individual agent measurement was produced at exactly that instant. Agent requests have a 1,500 ms ceiling; service probes have a 2,500 ms ceiling.

See [telemetry](07-supervision-et-telemetrie.md) for status meanings and [troubleshooting](09-diagnostic-et-depannage.md) for checks.
