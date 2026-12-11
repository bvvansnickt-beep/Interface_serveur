# 08 · Sécurité et maintenance

## Repository safeguards

- `config/servers.json` is ignored and mounted into the container read-only at runtime.
- The example config is generic; do not copy private URLs, addresses, tokens, UUIDs or user names into tracked files.
- API probing is server-side, uses only validated configured URLs, has bounded timeouts and does not return raw errors or agent URLs.
- The Docker image runs as a non-root user, drops Linux capabilities and uses `no-new-privileges` in Compose.
- Do not add secrets to browser-prefixed environment variables or client components.

## Infrastructure controls: evidence limits

The network design uses Tailscale, but the effective tailnet ACLs, firewall rules, SSH policy and device enrollment were not queried. The PDF contains historical setup records for UFW, Fail2ban and unattended upgrades, but they have not been checked against the current hosts. This repository also does not confirm scheduled backups. Do not treat any of these as presently active solely because they appear in historical notes.

On each machine, verify the current firewall, SSH access, automatic security updates and backup jobs through its own administration tools. Limit agent ingress to the portal host and do not expose agent ports publicly. Keep system and application credentials in the appropriate private secret store.

## Routine maintenance

1. Review OS, Docker and application updates before applying them.
2. Check storage mounts and free space before updates that write persistent data.
3. Verify that a backup completed and can be restored before data migrations.
4. Update the portal and check its health route, telemetry API and service probes.
5. Review logs locally; redact host addresses, access tokens and personal paths before sharing.
6. Re-check agent service/task status after OS or Python updates.

The current data in the repository supports these recommendations; it does not assert that a backup or maintenance automation is already configured.
