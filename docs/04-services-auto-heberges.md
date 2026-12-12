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
| U02 | `downtify` | Downtify |
| U02 | `nextcloud` | Nextcloud |
| Unassigned | `navidrome` | Navidrome (`UNKNOWN`, no URL) |

U03 has a configured telemetry agent but no declared service tiles. The portal creates one service tile per configured service in both its host rack and catalogue grouped by machine and category, maps status using the exact `serverId` and `serviceId`, and probes each service independently from the Next.js server. Cards include host identity, state, latency and a direct link. The overview reports online, offline, unavailable and unknown probes separately; a missing result remains unknown. Service IDs must be unique across the manifest, including unassigned placeholders. The service URL and display metadata stay in the private runtime manifest.

## Unassigned and unverified

Downtify and Nextcloud are configured on U02 in the private runtime manifest. Their direct URLs are kept out of this public documentation. Their service probes are independent of U02's telemetry agent and report the last real HTTP result. Navidrome remains an unassigned entry without a verified URL; it appears as `UNKNOWN`, without an access link or probe, under “Hôte à identifier”. Historical installation notes are not used to infer its machine or URL.

To activate one, assign it to the verified server and add its actual HTTP(S) URL to that server's service object. The API will probe only that declared URL and the rack tile will then appear under that host. Recheck from the portal host before calling the service online. Never put credentials in service URLs.

The service tile supports the Downtify light logo provided by the selfh.st icon collection (CC BY 4.0); the UI uses the same existing icon CDN integration as other services. If the external logo cannot load, it falls back to the generic app glyph. This logo mapping does not assert that Downtify is installed or configured.

## Discovery and state

For Docker-hosted applications, inspect `docker compose ps` and each compose project's declared services and volumes on the host. For CasaOS-managed applications, use its application inventory. For standalone web projects, inspect the systemd units or deployment directory. These host inventories were not available during this repository audit.

The portal service states are `online`, `offline`, `timeout`, `error` and `unknown`. A service without a verified URL is displayed as `unknown` and is not probed. They describe the configured service probe only. They are distinct from an agent's telemetry state and do not establish host power or general network health.
