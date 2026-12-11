# 05 · Stockage et données

## Confirmed and unknown

The U01 hardware entry in the local runtime manifest describes its storage as “NVMe + /mnt/stockage”. The Linux agent defaults to checking `/` and `/mnt/stockage`, deduplicating paths on the same filesystem and calculating a capacity-weighted usage percentage. A path that is absent or unreadable is omitted; if no usable filesystem is available, disk usage is `null`.

The current manifest does not describe U02 or U03 storage. The PDF describes external storage and several application data paths at different stages, but the repository does not verify current mounts, volumes, filesystem identity, or which application uses them. Treat Immich media location, music library location, any Nextcloud data directory and backup destinations as unconfirmed until checked on the host.

## Docker persistence

The portal container mounts the `config` directory read-only at `/app/config`; this is runtime configuration, not application data. The Dockerfile does not copy the private server manifest into the image. Other applications' volumes are not defined in this repository and must be documented alongside their actual Compose files.

Before a migration or container recreation, record each application's declared bind mounts/volumes and database location. Verify the destination filesystem is mounted before starting a container that writes data. A successful container start does not prove that the intended external disk is mounted. Preserve a verified backup before moving or changing persistent paths; this repository does not confirm an automated backup system.

## Safe checks

On Linux, use `findmnt`, `df -hT` and `docker inspect` to check mount and container mappings. On Windows, use `Get-Volume` and `Get-PSDrive`. Redact UUIDs, labels, usernames and paths that identify people before sharing output. Do not run recursive deletion or filesystem formatting commands as a troubleshooting shortcut.
