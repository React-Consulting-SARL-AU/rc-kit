## Architecture

### Modèle par défaut : le duo site + admin

```txt
apps/web     Worker <pfx>-web-<env>   — site public Astro ; lit tout par le binding de service API vers l'admin
apps/admin   Worker <pfx>-admin-<env> — back office TanStack Start + API Elysia /api/* + Better Auth /api/auth/* ; seul à lire D1, R2 et les secrets

packages/api     app Elysia (routes, schémas, Better Auth, IA), client Eden
packages/db      schéma Prisma, migrations SQL, clients générés
packages/shared  contrats partagés (enums, libellés, erreurs d'API, origines, Turnstile, rôles)
packages/design  assets de marque générés (logos, favicons, fichiers servis, réseaux sociaux, e-mails)
```

- Le site ne lit jamais la base ni un secret : il passe par le binding `API`. Pour garder le navigateur sur l'origine du site, il relaie les quelques routes publiques nécessaires (formulaire, médias) vers ce binding.
- L'admin sert lui-même `/api/*` (et `/media/*` s'il y a des médias R2). Les cookies Better Auth vivent sur son sous-domaine.
- Origines et ports locaux : une seule source dans `packages/shared/src/edge/origins.ts`.
- **Mono-tenant** : pas de multi-tenant dans le code. Un nouveau client d'un même produit = un déploiement complet (Workers, D1, R2, KV, expéditeur), déclaré comme un environnement Wrangler et nommé avec son propre préfixe (voir `cloudflare.md`).

### Assets de marque : `packages/design`

Tout fichier de marque d'un projet sort d'un seul paquet `@<scope>/design`, généré depuis le dessin du logo (composant ou tracés partagés) : on ne retouche jamais un fichier généré à la main. Modèles : React Box et Rihla Stay.

```txt
packages/design
  src/build.ts       efface assets/, appelle chaque module, écrit assets/index.json
  src/logos.ts       src/favicons.ts  src/social.ts  src/email.ts  (+ web.ts ou pwa.ts : fichiers servis par les apps)
  src/lib/           output.ts (writeAsset, writePng, index), copy.ts (accroche fr/en), utilitaires SVG
  src/assets.test.ts chaque fichier indexé existe à sa taille, formats des plateformes, copies servies identiques
  assets/            versionné : logos/{svg,png}, favicons, social/<réseau>, email, web/ ou pwa/, index.json
```

- Scripts : `assets:build` (génère, `vp fmt assets`, puis `assets:sync`), `assets:sync` (copie vers les `public/` des apps), `test`, `check:types`. `exports: { "./assets/*": "./assets/*" }` pour qu'une app importe un fichier généré.
- Réseaux : formats et noms de Rihla Stay (`social/linkedin/linkedin-company-cover-1128x191-fr.png`, `x-header-1500x500`, `instagram-story-1080x1920`…), en `-fr` et `-en` dès qu'un visuel porte l'accroche ; sur les couvertures LinkedIn et X, le texte commence après le premier quart, que le logo de la page recouvre.
- L'accroche est recopiée du hero du site dans `src/lib/copy.ts` : les deux changent ensemble.
- Les icônes natives d'une app Expo restent dans l'app mobile (build natif).

### Quand découper davantage : le cas React Box

React Box (`rbx`) est l'exception assumée : l'application est énorme (web, mobile Expo, comptabilité, OCR, temps réel, boîtes mail), donc l'API Elysia vit dans **son propre Worker** `rbx-api-prod`, à côté de `rbx-site-prod`, `rbx-app-prod`, `rbx-realtime-prod`, `rbx-jobs-prod` et `rbx-mail-prod`. Quel Worker sert quel chemin est déclaré une seule fois (`EDGE_ROUTES`), les fronts passent par l'API (Eden dans le navigateur, binding `API` côté serveur) et seul le Worker API détient les secrets.

On ne sort l'API de l'admin que si l'un de ces signaux est réel, pas anticipé :
- un deuxième client de l'API (app mobile, intégration tierce, MCP) qui ne doit pas dépendre du déploiement du back office ;
- des tâches de fond (crons, queues, Workflows) ou du temps réel (Durable Objects) qui méritent leur propre cycle de déploiement ;
- un bundle admin qui approche les limites de taille ou de démarrage d'un Worker.

Dans ce cas, reprendre le découpage React Box (un Worker par rôle, routes déclarées une fois) plutôt que d'en inventer un autre.
