# 06 · Installation et déploiement

## Local development

Prerequisites: Node.js 20 or another Next.js-supported runtime, npm, and a private runtime manifest if live host probes are required.

```bash
npm ci
cp config/servers.example.json config/servers.json
npm run dev
```

Edit `config/servers.json` for the local environment. It is ignored by Git. The example uses reserved sample values and contains no real homelab services. With no reachable agents, the UI should show unavailable measurements rather than sample readings.

## Docker deployment

The Dockerfile builds Next.js in stages and runs the standalone server as a non-root user on port 3000. Compose mounts `./config` read-only at `/app/config` and sets `CONFIG_PATH` to the mounted manifest. Validate the rendered configuration first:

```bash
docker compose config
docker compose up -d --build
docker compose ps
docker compose logs --tail 100 homelab-portal
```

The tracked Compose deployment publishes the application port. If you choose host networking locally, port mappings are ignored and agent requests follow the host network path. Check `docker compose config` to inspect the effective mode. Never commit private config or `.env` files.

## Agent installation

Linux agent source: `scripts/linux-agent.py`; its example systemd unit is `scripts/homelab-metrics.service`. The unit binds to loopback by default. To expose it to the portal privately, create `/etc/homelab-metrics.env` on the host with the correct `HOMELAB_METRICS_HOST` value for that host's Tailscale interface; keep that file out of Git and restrict its permissions. Review mount paths, user/group and firewall policy before enabling the unit. Install Python 3, place the reviewed script and unit, run `systemctl daemon-reload`, then `systemctl enable --now homelab-metrics`. Check `/health` and `/metrics` locally and from the portal host.

Windows agent source: `scripts/windows-agent.py`. Run it under the intended Windows account, verify `/health` and `/metrics`, then configure a scheduled task only after confirming the executable path, working directory, network access and GPU permissions. Restrict inbound agent traffic to the portal host. The actual Windows task and running script were not inspected in this repository audit.

## Update and rollback

Review `git status` and the diff before deployment; preserve uncommitted local changes. On the host, fetch the intended commit, review it, rebuild with `docker compose up -d --build`, and check the health route and API snapshot. Keep the last known working image/config and a verified data backup before changing application storage. Do not copy a generic example over the private manifest.
