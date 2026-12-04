# Instructions Codex

Avant toute intervention, lire [`CLAUDE.md`](CLAUDE.md), qui décrit l'architecture, la sécurité réseau, les conventions UI et les commandes du projet. Consulter également [`README.md`](README.md) pour l'installation et le format de configuration.

Règles impératives :

- TypeScript strict (`strict: true`) et zéro `any`.
- Toute requête vers les services et agents homelab reste côté serveur, depuis une route API (`/api/health`, `/api/metrics`). Limiter les agents à 1500 ms et les sondes de services à 2500 ms maximum. Les réponses API ne renvoient ni adresses internes, ni URL `metricsUrl`, ni erreurs brutes ; seule l'interface transmet `host` et les URL de service nécessaires à l'affichage et aux liens.
- `config/servers.json` est chargé à l'exécution et monté en volume Docker ; ne pas l'intégrer au build. Garder `config/servers.example.json` versionné et `config/servers.json` ignoré par Git.
- Avant de conclure un changement, valider `npx tsc --noEmit` et `npm run build` sans erreur. Vérifier aussi la compatibilité Docker et le volume `config/servers.json` lorsque le changement touche le déploiement.
