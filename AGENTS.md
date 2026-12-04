# Instructions Codex

Avant toute intervention, lire [`CLAUDE.md`](CLAUDE.md), qui décrit l'architecture, la sécurité réseau, les conventions UI et les commandes du projet. Consulter également [`README.md`](README.md) pour l'installation et le format de configuration.

Règles impératives :

- TypeScript strict (`strict: true`) et zéro `any`.
- Toute requête vers les services homelab reste côté serveur, depuis une route API. Limiter les timeouts à 2500 ms maximum et ne jamais renvoyer les adresses internes ou erreurs brutes au navigateur.
- `config/servers.json` est chargé à l'exécution et monté en volume Docker ; ne pas l'intégrer au build. Garder `config/servers.example.json` versionné et `config/servers.json` ignoré par Git.
- Avant de conclure un changement, valider `npx tsc --noEmit` et `npm run build` sans erreur. Vérifier aussi la compatibilité Docker et le volume `config/servers.json` lorsque le changement touche le déploiement.
