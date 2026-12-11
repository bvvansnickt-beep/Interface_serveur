# 03 · Réseau et connectivité

The documented topology uses Tailscale for private connectivity among the portal and enrolled homelab devices. Tailscale creates WireGuard-based encrypted paths where available and can relay traffic when a direct path is unavailable. This repository intentionally contains no real host addresses, tailnet DNS names, user identities, firewall source addresses or private routes.

```mermaid
flowchart LR
  Client[Private client] --> Portal[Portal host]
  Portal <-->|Tailscale| U01[U01 · Debian]
  Portal <-->|Tailscale| U02[U02 · Debian / Docker]
  Portal <-->|Tailscale| U03[U03 · Windows]
  Portal -->|HTTP probes| S1[Services declared for U01]
  Portal -->|HTTP probes| S2[Services declared for U02]
```

## Request path

The browser talks to the portal's same-origin `/api/metrics` endpoint. Next.js reads validated `metricsUrl` values and service URLs from the runtime manifest, then sends bounded requests from the server. Agent and service failures are reported independently. The API does not expose agent URLs or internal host addresses. Service URLs are passed to the client only for the configured clickable tiles, as required by the portal design.

The agent listens on its configured interface and port. Linux deployment is described by `scripts/homelab-metrics.service`; the checked-in unit contains an address example and must be adapted on each host. Windows firewall policy and task-scheduler setup are host operations and cannot be verified from this repository. Do not open the agent port to the public Internet.

## Verify without disclosing addresses

On each host, check that Tailscale is connected and that the agent is listening. From the portal host, test the configured agent endpoint and service endpoints, but redact addresses and response bodies before sharing output. Compare the same endpoint from the portal's actual runtime network namespace: a successful laptop test does not prove Docker or host-network connectivity.

If the portal uses Docker host networking, Compose port mappings do not apply. Verify the effective network mode on the deployment host before testing routes or changing firewall rules; bridge and host modes use different paths.

## Administration

Use the existing private Tailscale/SSH access for administration. Keep SSH keys and usernames out of this repository. Restrict agent ingress to the portal host using the host's actual firewall and network-interface names. The current effective firewall rules have not been independently queried, so the PDF's historic UFW rules are not stated as current policy.
