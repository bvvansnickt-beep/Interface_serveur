# Homelab Portal

Homelab Portal is a private dashboard for three configured homelab machines. It presents host telemetry and the availability of declared services in a rack-inspired interface. The Next.js server polls each configured agent and service; the browser receives normalized results and never contacts homelab endpoints directly. Missing measurements remain unavailable rather than being estimated.

## Current inventory

The runtime manifest in `config/servers.json` is the authoritative inventory for this checkout. It is private, ignored by Git, and loaded when the application starts. The currently available local manifest declares three nodes:

| Rack unit | Platform | Services declared in the local manifest |
|---|---|---|
| U01 | ASUS laptop, Debian 13, CasaOS | CasaOS, RomM, Nuit de l’Info |
| U02 | HP ProDesk 400 G5 Mini, Debian 13, Docker | Immich, Homelab Portal, Downtify, Nextcloud |
| U03 | Windows 11, Ryzen 7 5700X, RTX 5060 Ti 8 GB | Telemetry agent; no service tiles declared |
| Unassigned | Host not confirmed | Navidrome (`UNKNOWN`, no URL) |

Downtify and Nextcloud are configured on U02 in the ignored runtime manifest. Their private service URLs are intentionally absent from this public README. Navidrome remains an unassigned placeholder with no URL and is shown as `UNKNOWN`. The other rows are configured entries, not a live availability report; the API must be queried to know current reachability. Historical instructions are not treated as proof of deployment or as a source of active URLs.

## Architecture

```mermaid
flowchart LR
  Browser[Private browser] -->|same-origin polling| Portal[Homelab Portal<br/>Next.js /api/metrics]
  Portal -->|Tailscale / HTTPS or HTTP probes| U01[U01 · Debian 13<br/>CasaOS · RomM · Nuit de l’Info]
  Portal -->|Tailscale / probes| U02[U02 · Debian 13 + Docker<br/>Immich · Portal · Downtify · Nextcloud]
  Portal -->|Tailscale / agent| U03[U03 · Windows 11<br/>Telemetry]
  U01 --> Agent1[Linux metrics agent]
  U02 --> Agent2[Linux metrics agent]
  U03 --> Agent3[Windows metrics agent]
```

Tailscale provides private connectivity between enrolled devices. The exact routes, host addresses, and firewall rules are intentionally kept out of this public repository. See the [architecture](docs/01-architecture.md), [network](docs/03-reseau-et-connectivite.md), and [telemetry](docs/07-supervision-et-telemetrie.md) guides.

## Portal features

- Six focused views: overview, infrastructure rack, service catalogue, monitoring, storage and read-only settings.
- Rack units with host identity, declared hardware and service tiles.
- CPU, memory, disk, uptime and optional GPU/temperature readings from real agents.
- Independent service probes and agent states.
- Five-second polling by default, visibility-aware refresh and manual refresh.
- Explicit unavailable states for missing or invalid values.
- Service cards grouped by host, with independent service state and latency.
- Service catalogue subdivided by configured category, with explicit ONLINE, OFFLINE, TIMEOUT, ERROR and UNKNOWN counts.
- Search by host, hardware or configured service.
- Direct drill-down from each overview node to its rack faceplate and hosted service links.

The current UI uses segmented gauges, physical rack rails, mounting screws, a subtle dot field and concentric glyph marks on mixed graphite and warm-aluminium surfaces. Service tiles are generated from runtime configuration; an absent service is never invented in the UI. Host reachability, agent reachability and service probes remain separate signals.

## Run locally

Requirements: Node.js 20 or a Next.js-supported release, npm, and access to the configured agents if live telemetry is desired.

```bash
npm ci
Copy-Item config/servers.example.json config/servers.json
npm run dev
```

Edit the ignored `config/servers.json` with your own hosts and service URLs. Never commit it. The example is deliberately generic and is not a substitute for an actual homelab manifest.

## Deploy with Docker Compose

The tracked Compose file builds the application, publishes the configured HTTP port, mounts `./config` read-only at `/app/config`, and does not bake the private manifest into the image. Review the rendered config before deploying:

```bash
docker compose config
docker compose up -d --build
docker compose ps
docker compose logs --tail 100 homelab-portal
```

If you use a local Compose override for host networking, review the effective configuration before deployment; host networking ignores Compose port mappings. Keep private manifests and environment files outside Git. See [deployment](docs/06-installation-et-deploiement.md).

## Documentation

- [01 · Architecture](docs/01-architecture.md)
- [02 · Hardware](docs/02-infrastructure-materielle.md)
- [03 · Network and connectivity](docs/03-reseau-et-connectivite.md)
- [04 · Self-hosted services](docs/04-services-auto-heberges.md)
- [05 · Storage and data](docs/05-stockage-et-donnees.md)
- [06 · Installation and deployment](docs/06-installation-et-deploiement.md)
- [07 · Monitoring and telemetry](docs/07-supervision-et-telemetrie.md)
- [08 · Security and maintenance](docs/08-securite-et-maintenance.md)
- [09 · Diagnosis and troubleshooting](docs/09-diagnostic-et-depannage.md)

## Checks

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
docker compose config
```

See [AGENTS.md](AGENTS.md) and [CLAUDE.md](CLAUDE.md) for repository contribution and security constraints.
