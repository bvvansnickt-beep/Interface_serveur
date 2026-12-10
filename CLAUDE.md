# Guide de contribution — Homelab Portal

Ce document est la référence d'architecture et de conventions pour tout agent IA (Claude, Codex ou autre) et toute personne qui contribue au dépôt. Avant toute modification, lire également `AGENTS.md` et `README.md`.

## Objectif et architecture

Homelab Portal est un tableau de bord privé pour découvrir et ouvrir les services hébergés sur plusieurs serveurs Debian reliés par Tailscale. L'application est construite avec Next.js 15 ou ultérieur, App Router et TypeScript strict. Les serveurs et services sont décrits dans `config/servers.json`, monté dans le conteneur au démarrage : une modification de configuration ne doit pas nécessiter de reconstruire l'image.

Arborescence cible :

```text
.
├── config/
│   ├── servers.example.json  # exemple non sensible, versionné
│   └── servers.json          # configuration privée locale, ignorée par Git
├── src/
│   ├── app/                  # routes App Router, pages et routes API
│   ├── components/           # composants d'interface réutilisables
│   ├── lib/                  # configuration, réseau serveur et utilitaires
│   └── types/                # types partagés et schémas de données
├── .env.example
├── Dockerfile
└── docker-compose.yml
```

Garder les composants d'interface dans `src/components/`, la logique d'accès réseau dans `src/lib/` et les contrats de données dans `src/types/`. Les routes vivent dans `src/app/`. Ne pas ajouter de couche ou dépendance sans besoin concret.

## TypeScript et qualité

- `strict: true` doit rester activé dans la configuration TypeScript.
- Interdiction d'utiliser `any`, y compris dans les paramètres, retours, assertions ou types génériques. Préférer `unknown` puis valider ou réduire le type.
- Valider à l'exécution le JSON chargé depuis le volume : le typage statique ne valide pas les données externes. Produire des erreurs de configuration explicites et sûres.
- Donner des types de retour aux fonctions publiques et aux fonctions de traitement des données lorsque cela améliore la lisibilité.
- Éviter les assertions non vérifiées et les valeurs implicites. Gérer explicitement les champs absents et les erreurs.
- Ne jamais exposer au navigateur les chemins internes, les erreurs réseau brutes, les identifiants ou les secrets. Les seules adresses transmises à l'interface sont le champ `host` affiché et les URL de service déclarées nécessaires aux liens ; ne jamais transmettre `metricsUrl`.

## Configuration et réseau

`config/servers.json` est chargé côté serveur à l'exécution, depuis `CONFIG_PATH` (par défaut `./config/servers.json`). Il est fourni au conteneur en lecture seule par un volume Compose. Ne pas importer ce fichier dans un Client Component et ne pas l'intégrer à l'image au build.

Les vérifications des services et des agents passent exclusivement par les routes API serveur, notamment `GET /api/health` et `GET /api/metrics`. Le navigateur appelle le portail même origine ; le serveur Next.js effectue ensuite les requêtes vers les services sur le LAN ou Tailscale. Le JSON API ne contient ni adresse d'hôte ni URL d'agent. La route `/api/metrics` limite chaque agent à 1500 ms et les sondes de services à 2500 ms maximum.

- N'effectuer aucune requête de sondage directement depuis le navigateur.
- Limiter chaque requête sortante à 2500 ms maximum. Annuler la requête avec `AbortController` ou un mécanisme équivalent ; ne pas laisser les sondages bloquer la page.
- N'accepter comme cibles que les URL explicitement présentes dans la configuration validée. Ne jamais fabriquer une cible à partir de paramètres URL fournis par un client : prévenir SSRF et redirections vers des hôtes non autorisés.
- Ne pas suivre les redirections vers une cible différente sans validation. N'envoyer aucun secret dans les sondages et ne pas désactiver la validation TLS.
- Retourner un état borné (en ligne, hors ligne, délai dépassé ou erreur de configuration) et un temps de réponse si disponible. Une indisponibilité d'un service ne doit pas faire échouer le chargement global.
- Ne pas renvoyer les messages d'exception bruts au client. Journaliser côté serveur uniquement les informations utiles, sans secrets.
- Ne jamais exposer `metricsUrl`, de détails d'architecture superflus, de secrets ou d'erreurs brutes dans les bundles, réponses API, logs client ou messages d'erreur. La page affiche seulement les adresses et liens explicitement demandés par la configuration.
- Le frontend actualise la télémétrie toutes les 5000 ms, suspend le polling lorsque l'onglet est masqué et conserve les dernières valeurs valides si une requête échoue.

## Interface

Créer une interface de contrôle matérielle, sobre, sombre par défaut et responsive, inspirée d'une baie rack et utilisable au clavier comme sur petit écran. Structurer la page avec une barre système compacte, une synthèse d'infrastructure issue exclusivement des métriques disponibles, puis des façades rack horizontales qui regroupent identité, télémétrie et services de chaque nœud. Respecter les contrastes, les états de focus visibles, les libellés accessibles et les préférences de mouvement réduit. Ne jamais présenter de métrique calculée à partir d'une donnée absente ni de valeur décorative comme une mesure réelle. Utiliser Tailwind CSS pour les styles et `lucide-react` pour les icônes ; les noms d'icône de la configuration doivent être résolus au travers d'une liste autorisée, jamais rendus comme HTML.

La recherche globale doit être accessible par le raccourci `/`. Ne pas intercepter ce raccourci quand l'utilisateur saisit déjà dans un champ, une zone éditable ou un élément de formulaire. Prévoir un moyen visible d'ouvrir la recherche et une fermeture accessible au clavier.

## Docker et exploitation

Le `Dockerfile` doit rester multi-stage, léger et compatible avec la version de Node prise en charge par Next.js. Le conteneur écoute sur `0.0.0.0:3000`. `docker-compose.yml` publie le port configurable et monte le répertoire `./config` en lecture seule à `/app/config`, afin que le fichier privé `servers.json` et l'exemple de repli soient disponibles à l'exécution. Ne jamais incorporer la configuration privée ni `.env` dans l'image.

Le service de santé du portail vérifie l'application, pas la disponibilité de tous les services homelab : une panne d'un service ne doit pas redémarrer le portail en boucle. Utiliser un utilisateur non privilégié dans le conteneur lorsque la configuration Next.js le permet.

## Commandes

Les scripts dépendent du `package.json` du dépôt. Les commandes de référence à maintenir sont :

```bash
npm run dev
npx tsc --noEmit
npm run lint
npm run build
docker compose config
docker compose up -d --build
```

Ne pas prétendre qu'une commande a réussi sans l'avoir exécutée. Ajouter ou modifier les tests pertinents avec les fonctionnalités, et corriger les régressions avant de conclure.

## Règles de contribution

Faire des changements ciblés, documenter toute nouvelle variable ou clé de configuration et mettre à jour `servers.example.json` si le format change. Garder `config/servers.json`, `.env` et toute donnée d'infrastructure réelle hors du contrôle de version. Ne jamais ajouter de secret, jeton, mot de passe, clé privée ou information d'accès dans le dépôt, les exemples, les logs ou les captures.
