# Homelab Portal · Hardware Monitor

Console privée de supervision pour trois unités d'infrastructure. L'interface reprend les codes d'une baie rack : façades métalliques, sérigraphie technique, LED physiques et jauges à segments. Les mesures proviennent d'agents Python légers installés sur les machines ; aucune valeur n'est simulée.

## Architecture

```text
 Navigateur privé
       │ même origine
       ▼
 Homelab Portal · Next.js :3000 ─────── Tailscale ───────┬─ U01 ASUS / Debian :9101/metrics
       │ /api/metrics                                     ├─ U02 HP / Debian :9101/metrics
       ├── métriques (GET, timeout 1 500 ms)               └─ U03 Windows :9101/metrics
       └── sondes services (GET/HEAD, timeout court)
              │
              └── JSON normalisé sans URL d'agent
```

Les requêtes vers les agents et services sont effectuées par les routes Next.js, jamais depuis le navigateur. Les adresses `metricsUrl` ne sont pas incluses dans les propriétés client. Chaque machine est interrogée en parallèle ; une unité éteinte ou un service inaccessible n'empêche pas les autres résultats de s'afficher.

## Les trois unités

| Rack | Machine | Adresse Tailscale | Agent | Détails connus |
|---|---|---|---|---|
| U01 · ASUS SERVER | PC portable ASUS, Debian 13 + CasaOS | `100.112.141.10` | Linux | CasaOS, Navidrome, Downtify, RomM et autres services définis dans la configuration |
| U02 · MAIN SERVER | HP ProDesk 400 G5 Desktop Mini, Debian 13 + Docker | `100.84.54.88` | Linux (`serveur2`) | Immich et Homelab Portal sur le port 3000 |
| U03 · WORKSTATION GAMER | Workstation Gamer / Benot, Windows 11 | `100.76.32.72` | Windows | Ryzen 7 5700X, RTX 5060 Ti 8 Go, 16 Go DDR4 3600 MHz |

La configuration personnelle complète se trouve dans `config/servers.json`, ignoré par Git. Elle est incluse ici uniquement dans le checkout local. Le dépôt ne versionne que `config/servers.example.json`, un exemple générique.

## Interface de supervision

La page regroupe un état global, le nombre de machines et de services joignables, la moyenne CPU des mesures disponibles et la mémoire cumulée lorsque les agents la fournissent. Les unités U01–U03 forment une baie rack horizontale, avec identité matérielle, télémétrie en direct et raccourcis des services dans chaque façade. Les mesures absentes sont affichées comme indisponibles ; le portail ne simule aucune valeur. La recherche reste accessible au clavier avec `/` et s'efface avec `Échap`.

## Démarrage du portail

Prérequis : Node.js pris en charge par Next.js, npm, puis Docker Engine et Compose sur l'hôte de production.

```bash
npm ci
npm run dev
```

Ouvrir `http://localhost:3000`. Les mesures restent `--` tant que les agents ne sont pas joignables. En production :

```bash
docker compose config
docker compose up -d --build
docker compose logs -f homelab-portal
```

Compose publie le portail sur `3000`, monte `./config` en lecture seule et utilise un conteneur non privilégié. Le port 9101 n'est pas publié par Compose : les agents doivent être joignables par Tailscale depuis l'hôte qui exécute Next.js. Pour mettre à jour l'application :

```bash
git pull && docker compose up -d --build
```

Le montage de configuration reste en place pendant la reconstruction. `config/servers.json` ne doit jamais être commité. Comme il est ignoré par Git, transférez la copie privée préparée dans ce checkout vers l'hôte de déploiement par un canal Tailscale/SSH de confiance, puis protégez-la :

```bash
scp config/servers.json utilisateur@100.84.54.88:/opt/homelab-portal/config/servers.json
ssh utilisateur@100.84.54.88 'chmod 600 /opt/homelab-portal/config/servers.json'
```

Adaptez l'utilisateur et l'hôte à votre installation ; ne remplacez pas ce fichier par l'exemple générique si vous souhaitez superviser les trois unités.

## Configuration

`config/servers.json` contient un objet `{ "servers": [...] }`. Les propriétés historiques `id`, `name`, `host`, `description` et `services` restent prises en charge.

| Propriété | Requise | Description |
|---|---:|---|
| `id`, `name`, `host`, `description`, `services` | Oui | Identité stable, libellé, IP Tailscale, description et liste de services |
| `rackUnit` | Non | Position du panneau, par exemple `U01` |
| `role` | Non | Signalétique, par exemple `MAIN SERVER` |
| `metricsUrl` | Non | URL HTTP(S) de l'agent, par exemple `http://100.112.141.10:9101/metrics` |
| `hardware` | Non | Informations matérielles connues ; chaque propriété est facultative |
| `hardware.cpuModel`, `gpuModel`, `ramTotal`, `storage`, `os` | Non | Modèle ou description de la ressource, sans valeur déduite |
| `services[]` | Oui | Services déclarés avec `id`, `name`, `url`, `icon`, `category`, `description` |

L'exemple générique `config/servers.example.json` montre ces champs sans contenir les IP ou services personnels. Le chargeur valide le JSON et les URL HTTP(S) côté serveur. Si `servers.json` manque, l'application se replie sur l'exemple. Une URL d'agent absente signifie `unconfigured`, et non une machine en ligne.

## API et télémétrie

`GET /api/metrics` renvoie `updatedAt`, la liste `machines` et l'état/latence de chaque service. Chaque machine comporte `machineId`, `agentOnline`, `agentStatus` (`online`, `partial`, `unreachable`, `timeout`, `error`, `unconfigured`), et les mesures `cpuPercent`, `cpuTemp`, `ramUsedGb`, `ramTotalGb`, `gpuPercent`, `gpuTemp`, `vramUsedGb`, `vramTotalGb`, `diskPercent`, `uptime`. Toute mesure inconnue est `null`. `partial` signifie que l'agent répond mais que des mesures requises manquent. `timeout` indique que l'agent n'a pas répondu dans le délai de 1 500 ms, `unreachable` que l'agent est injoignable ou déclare `online: false`, et `error` une réponse HTTP ou JSON invalide. Ces statuts décrivent l'agent de télémétrie, pas l'alimentation ou la connectivité générale de la machine ; les sondes de services sont indépendantes.

La route interroge simultanément les agents, avec un timeout de 1 500 ms par machine, et les services web avec le contrôle court existant. Les redirections d'agents ne sont pas suivies. Un timeout, un JSON illisible ou une panne réseau rend seulement l'agent correspondant indisponible. Les sondes de service gardent leur propre timeout. Aucune sonde d'alimentation ou de connectivité générale de la machine n'est effectuée. `GET /api/health` reste disponible pour la santé générale des services.

Le portail récupère immédiatement les mesures puis les actualise toutes les cinq secondes. Il conserve les dernières valeurs si une actualisation échoue, n'empile pas de requêtes, annule la requête lors du démontage et suspend les appels périodiques lorsque l'onglet est masqué. Le bouton de rafraîchissement lance une collecte immédiate.

## Installation de l'agent Linux (U01 et U02)

L'agent `scripts/linux-agent.py` n'utilise que la bibliothèque standard Python et expose `/health` et `/metrics` sur le port 9101. Il lit `/proc/stat`, `/proc/meminfo`, les capteurs CPU identifiables, `/proc/uptime`, interroge `nvidia-smi` avec un délai court s'il existe, et utilise `statvfs` pour les disques. Le premier échantillon CPU renvoie `null`, car aucune différence temporelle n'est encore disponible. Température/GPU indisponibles restent `null`.

Pour U01, copier les deux fichiers sur la machine :

```bash
sudo useradd --system --user-group --no-create-home --shell /usr/sbin/nologin homelab-metrics
sudo install -d -o root -g root -m 0755 /opt/homelab-metrics
sudo install -o root -g root -m 0755 scripts/linux-agent.py /opt/homelab-metrics/linux-agent.py
sudo install -o root -g root -m 0644 scripts/homelab-metrics.service /etc/systemd/system/homelab-metrics.service
```

Le service déclare le bind Tailscale U01 `100.112.141.10`. Pour U02, modifier `HOMELAB_METRICS_HOST` dans la copie du fichier unit en `100.84.54.88`. Vérifier que Tailscale est installé et connecté, puis activer le service :

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now homelab-metrics
sudo systemctl status homelab-metrics
sudo journalctl -u homelab-metrics -f
curl http://100.112.141.10:9101/health
curl http://100.112.141.10:9101/metrics
```

U02 doit remplacer l'adresse dans les deux commandes `curl`. Le fichier systemd lance Python sans privilèges root, redémarre après crash, active `NoNewPrivileges`, `ProtectSystem`, `ProtectHome` et `PrivateTmp`, et attend le réseau/Tailscale.

### Stockage et pare-feu Linux

`HOMELAB_DISK_PATHS` accepte une liste séparée par virgules, par défaut `/,/mnt/stockage`. Les chemins sur un même périphérique (`st_dev`) sont dédupliqués. L'agent additionne les octets utilisés et la capacité totale de chaque périphérique distinct, puis calcule le ratio global pondéré ; il ne fait pas une moyenne non pondérée des pourcentages. Un chemin absent ou illisible est omis. Modifiez l'environnement dans le fichier systemd si le stockage est monté ailleurs.

L'agent Linux est lié à son adresse Tailscale dédiée, pas à toutes les interfaces. En complément, si U02 héberge le portail, limiter le port entrant à son IP Tailscale (adapter l'interface ou la règle au pare-feu installé) :

```bash
sudo ufw allow in on tailscale0 from 100.84.54.88 to any port 9101 proto tcp
sudo ufw status numbered
```

Ne créez aucune règle de redirection de port sur le routeur Internet. Vérifiez qu'aucune règle large existante ne rend 9101 accessible depuis le LAN/WAN.

## Installation de l'agent Windows (U03)

`scripts/windows-agent.py` utilise `GetSystemTimes`, `GlobalMemoryStatusEx`, `GetDiskFreeSpaceExW` et `GetTickCount64` via `ctypes`. Le CPU est calculé par différence d'échantillons ; son premier résultat est `null`. La température CPU n'est pas simulée et reste `null`. Si `nvidia-smi` est absent ou échoue, les quatre champs GPU restent `null` sans bloquer CPU/RAM/disque/uptime. Les logs tournants sont écrits sous `%LOCALAPPDATA%\HomelabPortal\logs`.

Installer Python 3, puis ouvrir PowerShell et tester le script :

```powershell
py -3 --version
py -3 .\scripts\windows-agent.py
```

Vérifier depuis le poste ou depuis le portail que Tailscale est actif :

```powershell
Invoke-RestMethod http://100.76.32.72:9101/health
Invoke-RestMethod http://100.76.32.72:9101/metrics
```

### Démarrage automatique et pare-feu Windows

Dans le Planificateur de tâches, créer une tâche (et non une tâche de console visible) :

1. Déclencheur **Au démarrage** ou **À l'ouverture de session** de l'utilisateur qui exécute l'agent.
2. Action **Démarrer un programme** : `pythonw.exe` de la même installation Python, avec `scripts\windows-agent.py` en argument et le dossier du dépôt en répertoire de démarrage.
3. Sélectionner **Exécuter que l'utilisateur soit connecté ou non** si l'accès au GPU et au réseau est confirmé dans ce contexte ; sinon utiliser le déclencheur d'ouverture de session.
4. Dans les paramètres, activer le redémarrage après échec et éviter plusieurs instances simultanées.

Pour trouver le chemin Python : `py -3 -c "import sys; print(sys.executable)"`; `pythonw.exe` se trouve dans le même répertoire. Restreindre l'entrée au portail (ici U02) sur le réseau Tailscale :

```powershell
New-NetFirewallRule -DisplayName "Homelab metrics from Tailscale portal" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 9101 -RemoteAddress 100.84.54.88 -Profile Any
```

Si le portail est hébergé ailleurs, remplacer `100.84.54.88` par son adresse Tailscale. Examiner les règles entrantes préexistantes et ne pas créer d'autorisation générique ou de transfert Internet pour le port 9101.

## Contrôles et dépannage

```bash
npx tsc --noEmit
npm run lint
npm run build
python3 -m unittest scripts.test_agents
curl http://100.112.141.10:9101/health
curl http://100.112.141.10:9101/metrics
curl http://localhost:3000/api/metrics
```

| Symptôme | Vérification |
|---|---|
| Unité `OFFLINE` | `tailscale status`, `systemctl status homelab-metrics`, IP configurée dans `metricsUrl`, bind de l'agent et pare-feu source/interface |
| U03 `POWER OFF // STANDBY` | L'agent ne répond pas ; l'interface conserve la fiche matérielle et ne prétend pas mesurer la prise connectée |
| Mesures GPU `--` | Tester `nvidia-smi`; vérifier pilote NVIDIA, PATH et accès GPU de l'utilisateur du service/de la tâche |
| Température CPU `--` | Aucun capteur CPU identifiable ou lecture refusée ; la valeur reste volontairement indisponible |
| CPU `--` au premier appel | Normal : il faut deux échantillons de `/metrics` pour calculer une différence |
| Disque secondaire absent | Vérifier le montage `/mnt/stockage`, `HOMELAB_DISK_PATHS` et les permissions de traversée |
| Service `TIMEOUT` | Tester son URL depuis l'hôte Next.js et vérifier DNS/Tailscale, pare-feu, port et état du conteneur |
| API 500 | Vérifier que `config/servers.json` est un JSON valide monté dans `/app/config` et que les URLs ont le schéma `http` ou `https` |

Les icônes CasaOS et RomM utilisent leurs SVG clair publiés par [selfh.st/icons](https://github.com/selfhst/icons) ; les autres services ont un pictogramme de secours cohérent. Les fichiers d'icône sont chargés depuis le CDN et basculent sur le fallback Lucide en cas d'échec. Les logos du dépôt selfh.st/icons sont sous licence CC BY 4.0 ; voir son fichier de licence pour les conditions d'attribution.
