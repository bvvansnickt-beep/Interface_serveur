# 02 · Infrastructure matérielle

The local runtime manifest is the source for the rack identities and configured hardware shown by this checkout. The PDF is historical context; older installation notes can describe a former OS or a proposed change. Missing hardware fields are intentionally not inferred.

| Unit | Confirmed in current local manifest | Role reflected by configured services |
|---|---|---|
| U01 | ASUS laptop, Debian 13, CasaOS; storage label “NVMe + /mnt/stockage” | CasaOS, RomM and Nuit de l’Info |
| U02 | HP ProDesk 400 G5 Desktop Mini, Debian 13, Docker host | Immich, Homelab Portal, Downtify and Nextcloud |
| U03 | Gaming PC, Windows 11, AMD Ryzen 7 5700X, NVIDIA GeForce RTX 5060 Ti 8 GB | Windows metrics agent; no service tiles configured |

The processor model for U01 and U02, exact RAM capacities and storage details for U02/U03 are not populated in the local manifest. The PDF contains older and proposed values, so this guide does not treat them as current facts. Verify on the physical host before adding specifications.

## Telemetry boundaries

The Linux agent reads host CPU, memory, CPU temperature where an exposed sensor is accessible, uptime, disk usage for configured mount paths, and NVIDIA readings when `nvidia-smi` is installed. The Windows agent uses Windows system APIs for CPU, memory, disk and uptime, and `nvidia-smi` for NVIDIA GPU values. Neither agent fabricates unavailable values. CPU temperature is explicitly unsupported by the Windows script; Linux temperature depends on kernel sensor exposure and permissions.

The portal's U01–U03 labels denote entries in the current local manifest. They do not prove power state, successful network reachability, agent installation version, or service availability. Current agent and service states come from the API snapshot.

## Update inventory safely

Edit only the private runtime manifest on the deployment host after verifying the physical device. Keep `config/servers.example.json` generic. Do not add disk UUIDs, personal identifiers, IPs, serial numbers or machine names that should not be public. An omitted or unknown value should remain omitted.
