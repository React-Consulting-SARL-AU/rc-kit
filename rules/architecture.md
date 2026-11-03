## Architecture

### Modèle par défaut : le duo site + admin

```txt
apps/web     Worker <pfx>-web-<env>   — site public Astro ; lit tout par le binding de service API vers l'admin
apps/admin   Worker <pfx>-admin-<env> — back office TanStack Start + API Elysia /api/* + Better Auth /api/auth/* ; seul à lire D1, R2 et les secrets

packages/api     app Elysia (routes, schémas, Better Auth, IA), client Eden
packages/db      schéma Prisma, migrations SQL, clients générés
packages/shared  contrats partagés (enums, libellés, erreurs d'API, origines, Turnstile, rôles)
```

- Le site ne lit jamais la base ni un secret : il passe par le binding `API`. Pour garder le navigateur sur l'origine du site, il relaie les quelques routes publiques nécessaires (formulaire, médias) vers ce binding.
- L'admin sert lui-même `/api/*` (et `/media/*` s'il y a des médias R2). Les cookies Better Auth vivent sur son sous-domaine.
- Origines et ports locaux : une seule source dans `packages/shared/src/edge/origins.ts`.
- **Mono-tenant** : pas de multi-tenant dans le code. Un nouveau client d'un même produit = un déploiement complet (Workers, D1, R2, KV, expéditeur), déclaré comme un environnement Wrangler et nommé avec son propre préfixe (voir `cloudflare.md`).

### Quand découper davantage : le cas React Box

React Box (`rbx`) est l'exception assumée : l'application est énorme (web, mobile Expo, comptabilité, OCR, temps réel, boîtes mail), donc l'API Elysia vit dans **son propre Worker** `rbx-api-prod`, à côté de `rbx-site-prod`, `rbx-app-prod`, `rbx-realtime-prod`, `rbx-jobs-prod` et `rbx-mail-prod`. Quel Worker sert quel chemin est déclaré une seule fois (`EDGE_ROUTES`), les fronts passent par l'API (Eden dans le navigateur, binding `API` côté serveur) et seul le Worker API détient les secrets.

On ne sort l'API de l'admin que si l'un de ces signaux est réel, pas anticipé :
- un deuxième client de l'API (app mobile, intégration tierce, MCP) qui ne doit pas dépendre du déploiement du back office ;
- des tâches de fond (crons, queues, Workflows) ou du temps réel (Durable Objects) qui méritent leur propre cycle de déploiement ;
- un bundle admin qui approche les limites de taille ou de démarrage d'un Worker.

Dans ce cas, reprendre le découpage React Box (un Worker par rôle, routes déclarées une fois) plutôt que d'en inventer un autre.
