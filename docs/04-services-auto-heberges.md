# 04 · Services auto-hébergés

## Confirmed runtime manifest

The following applications are declared by the local, ignored `config/servers.json`. This confirms portal configuration, not that a process is presently running. Availability is checked at runtime and can change between requests.

| Unit | Service ID | Configured service |
|---|---|---|
| U01 | `casaos` | CasaOS |
| U01 | `romm` | RomM |
| U01 | `nuit-info` | Nuit de l’Info |
| U02 | `immich` | Immich |
| U02 | `homelab-portal` | Homelab Portal |

U03 has a configured telemetry agent but no declared service tiles. The portal creates one service tile per configured service in both its host rack and catalogue grouped by machine, maps status using the exact `serverId` and `serviceId`, and probes each service independently from the Next.js server. Cards include host identity, state, latency and a direct link. IDs must remain unique within each host. The service URL and display metadata stay in the private runtime manifest.

## Historical or unconfirmed

The PDF records earlier discussions and changing deployments. It mentions Navidrome and Downtify at different points, but neither appears in the current local manifest. It also contains a Nextcloud Docker installation recipe and follow-up setup steps; that is not proof of a running installation. No Nextcloud or Downtify URL, container, or live health result is available from the local repository. Therefore these applications are not shown as operational and no fabricated tile was added.

The UI already supports a future integration without code changes: add a verified service object to the private runtime manifest, with a stable `id`, actual `name`, HTTP(S) `url`, allowed `icon`, `category` and concise `description`. The API will probe the declared URL and the rack tile will be associated with that server. Recheck from the portal host before calling the service online. Do not reuse credentials from PDF examples.

The service tile supports the Downtify light logo provided by the selfh.st icon collection (CC BY 4.0); the UI uses the same existing icon CDN integration as other services. If the external logo cannot load, it falls back to the generic app glyph. This logo mapping does not assert that Downtify is installed or configured.

## Discovery and state

For Docker-hosted applications, inspect `docker compose ps` and each compose project's declared services and volumes on the host. For CasaOS-managed applications, use its application inventory. For standalone web projects, inspect the systemd units or deployment directory. These host inventories were not available during this repository audit.

The portal service states are `online`, `offline`, `timeout` and `error`. They describe the configured service probe only. They are distinct from an agent's telemetry state and do not establish host power or general network health.
