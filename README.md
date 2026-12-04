# Homelab Portal

Homelab Portal est un portail web privé pour accéder en un clic aux services auto-hébergés sur deux serveurs Debian. Les machines communiquent sur leur réseau privé Tailscale ; le portail fournit une interface unique pour CasaOS, les applications et les sites hébergés.

## Architecture

```text
┌────────────────────┐       HTTPS/HTTP       ┌──────────────────────────┐
│ Navigateur du LAN  │ ─────────────────────▶ │ Homelab Portal           │
│ ou du réseau privé │                         │ Next.js :3000             │
└────────────────────┘                         │ UI + routes API serveur  │
                                               └────────────┬─────────────┘
                                                            │
                                        sondes HTTP côté serveur (≤ 2500 ms)
                                                            │
                                      Réseau privé Tailscale │
                                  ┌─────────────────────────┴─────────────┐
                                  ▼                                       ▼
                    ┌────────────────────────┐             ┌────────────────────────┐
                    │ Serveur principal       │             │ Serveur secondaire     │
                    │ HP ProDesk 400 G5 Mini │             │ Debian                 │
                    │ 100.112.141.10         │             │ adresse Tailscale       │
                    └────────────────────────┘             └────────────────────────┘
```

Les requêtes de santé transitent par l'API Next.js. Le navigateur n'interroge donc jamais directement les services et ne reçoit pas leur topologie réseau.

## Fonctionnalités

### V1

- Vue unifiée des serveurs et raccourcis vers CasaOS, Immich, Nextcloud, RomM, Jellyfin, AdGuard Home, Vaultwarden et les sites Nginx.
- Configuration déclarative de serveurs et services dans `config/servers.json`, modifiable sans reconstruire l'image.
- Indicateur d'état via `/api/health`, avec sondes côté serveur et délais bornés.
- Interface sombre, responsive, recherche globale et raccourci clavier `/`.

### Feuille de route V2

- Métriques CPU, RAM, température et espace disque via `/api/metrics`.
- Authentification par PIN pour protéger l'accès au portail.
- Actions d'administration encadrées : Wake-on-LAN et redémarrage de conteneurs.

Les actions d'administration devront être authentifiées et autorisées côté serveur avant leur activation.

## Infrastructure de référence

| Serveur | Matériel / OS | Adresse Tailscale | Stockage |
|---|---|---|---|
| Principal | HP ProDesk 400 G5 Mini, Intel Core i3-9100T, 8 à 16 Go RAM | `100.112.141.10` | SSD NVMe système et AppData ; disque USB 3.0 monté dans `/mnt/stockage` pour médias et sauvegardes |
| Secondaire | PC serveur sous Debian | À configurer, par exemple `100.x.x.x` | À renseigner selon l'installation |

## Prérequis

- Node.js compatible avec la version de Next.js retenue et npm pour le développement local.
- Docker Engine et le plugin Docker Compose sur le serveur de déploiement.
- Accès Tailscale fonctionnel depuis l'hôte qui exécute le portail vers les services configurés.
- Un fichier privé `config/servers.json` créé à partir de `config/servers.example.json`.

## Installation locale

1. Cloner le dépôt et se placer à sa racine.
2. Créer la configuration locale et l'environnement :

   ```bash
   cp config/servers.example.json config/servers.json
   cp .env.example .env.local
   ```

3. Modifier `config/servers.json` avec les adresses et ports réellement accessibles depuis la machine de développement. Ne pas commiter ce fichier. S'il est absent, l'application démarre avec la configuration d'exemple.
4. Installer les dépendances une fois le `package.json` applicatif présent, puis lancer :

   ```bash
   npm install
   npm run dev
   ```

5. Ouvrir `http://localhost:3000`.

Le dépôt est actuellement cadré par ses fichiers fondateurs ; les scripts ne seront disponibles qu'après l'ajout du code applicatif et de son `package.json`.

## Déploiement sur Debian / CasaOS avec Docker

Sur l'hôte Docker, cloner le dépôt dans un répertoire persistant, par exemple `/opt/homelab-portal`, puis préparer les fichiers privés :

```bash
cd /opt/homelab-portal
cp config/servers.example.json config/servers.json
cp .env.example .env
```

Modifier `config/servers.json` et `.env` selon l'installation. Vérifier que le conteneur peut joindre les IP Tailscale des serveurs. Le fichier `docker-compose.yml` publie le port `3000` par défaut et monte `./config` en lecture seule ; la configuration sera lue à l'exécution. Puis lancer :

```bash
docker compose config
docker compose up -d --build
docker compose logs -f
```

Dans CasaOS, le portail peut être ajouté comme application Docker Compose en pointant vers le dépôt ou vers son fichier Compose, selon la version installée. Pour un accès distant, préférer le réseau privé Tailscale ou un reverse proxy configuré avec authentification et TLS. Ne pas publier directement sur Internet les interfaces d'administration comme Vaultwarden ou AdGuard Home.

### Mise à jour rapide

Depuis le répertoire du dépôt sur le serveur :

```bash
git pull && docker compose up -d --build
```

Le volume `config` conserve la configuration privée lors des reconstructions. Sauvegarder ce répertoire séparément et vérifier les changements de format lors d'une mise à jour.

## Configuration des serveurs et services

Le fichier `config/servers.json` contient un objet JSON avec une propriété `servers`, un tableau de serveurs. Chaque serveur porte un `id` stable, un nom, une adresse d'hôte et éventuellement une description. `services` contient ses services ; chaque service a un `id`, un nom, une URL complète, une icône Lucide, une catégorie et une description. Les URL doivent être joignables depuis le processus Next.js.

Exemple de structure (les commentaires sont explicatifs et ne sont pas à copier : JSON n'autorise pas les commentaires) :

```json
{
  "servers": [
    {
      "id": "principal",
      "name": "HP ProDesk 400 G5 Mini",
      "host": "100.112.141.10",
      "description": "Debian, Docker et CasaOS",
      "services": [
        {
          "id": "jellyfin",
          "name": "Jellyfin",
          "url": "http://100.112.141.10:8096",
          "icon": "Clapperboard",
          "category": "Médias",
          "description": "Films et séries"
        }
      ]
    }
  ]
}
```

Les noms d'icône doivent appartenir au catalogue d'icônes pris en charge par l'interface. Utiliser des identifiants uniques pour les serveurs et services. Garder les adresses, ports, noms DNS et chemins personnels dans le `servers.json` local ; seuls des exemples peuvent figurer dans le dépôt.

Une instance complète de démonstration est fournie dans [`config/servers.example.json`](config/servers.example.json). Après l'avoir copiée, répartir les services sur les serveurs réellement utilisés, puis remplacer les valeurs d'exemple du serveur secondaire.

## Variables d'environnement

Voir [`.env.example`](.env.example). `PORT` définit le port d'écoute du portail, `CONFIG_PATH` le chemin du JSON côté serveur et `REFRESH_INTERVAL_MS` la fréquence de rafraîchissement de l'interface. Les variables de PIN et jetons API sont réservées aux fonctionnalités futures ; ne pas les renseigner tant qu'elles ne sont pas implémentées. Ne jamais préfixer une variable serveur secrète par `NEXT_PUBLIC_`.

## Vérification

Une fois l'application et ses dépendances en place, les commandes de référence sont :

```bash
npx tsc --noEmit
npm run lint
npm run build
docker compose config
```

## Fichiers privés

`config/servers.json`, `.env` et `.env.local` sont ignorés par Git. Ne pas y placer d'identifiants en clair si une solution de secrets appropriée est disponible ; les exemples ne doivent contenir aucune donnée d'accès réelle.
