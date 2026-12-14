# `rc.config.json`

Un fichier à la racine de chaque projet, lu par la CLI `rc` (depuis n'importe quel sous-dossier : `rc` remonte jusqu'à lui). Il ne contient que des noms et des identifiants, jamais une valeur secrète.

```jsonc
{
  "$schema": "./node_modules/@react-consulting/rc-kit/schema/rc.config.schema.json",
  "project": "contoso-immo",
  "kit": ">=0.13.0",
  "prefix": "ctm",
  "account": "contoso",
  "apps": {
    "admin": { "path": "apps/admin" },
    "web": { "path": "apps/web", "dependsOn": ["admin"] }
  },
  "infisical": {
    "projectId": "11111111-1111-4111-8111-111111111111",
    "environments": {
      "dev": "dev",
      "production": "prod"
    }
  },
  "sentry": {
    "org": "contoso",
    "projects": { "admin": "ctm-admin", "web": "ctm-web" }
  },
  "devEnvFiles": [
    { "path": "apps/admin/.dev.vars" },
    { "path": "apps/web/.env", "include": ["PUBLIC_*"] }
  ],
  "naming": {
    "legacy": []
  }
}
```

Clés facultatives des contrôles de dépôt :

```jsonc
{
  "prisma": {
    "stamp": "src/generated/.prisma-inputs.sha256",
    "runtimePatch": { "markers": ["LazyGraphNodes", "globalThis.Buffer"] }
  },
  "i18n": {
    "locales": ["en", "fr"],
    "outputs": [
      { "path": "packages/i18n/src/web", "exclude": ["api", "emails"] },
      { "path": "packages/i18n/src/server", "include": ["api", "emails"] }
    ],
    "extraSources": [{ "directory": "packages/auth/src/email/messages", "namespace": "emails" }]
  }
}
```

| Clé | Rôle |
|---|---|
| `project` | slug du projet |
| `kit` | version de `@react-consulting/rc-kit` attendue, en plage semver (`>=0.13.0`) ; `rc` refuse de tourner avec un kit installé plus ancien et demande de mettre `@react-consulting/rc-kit` à jour |
| `prefix` | préfixe Cloudflare de 3 lettres, unique sur tous les comptes |
| `account` | clé de l'entité propriétaire (minuscules et tirets), la même dans tous les projets de l'entité ; `rc check:naming` vérifie que chaque `wrangler.jsonc` déclare un `account_id` valide, le même pour tous les Workers du projet |
| `apps.<nom>.path` | dossier du Worker (contient `wrangler.jsonc`) ; le rôle du Worker est le nom de la clé (`admin`, `web`, `api`…) |
| `apps.<nom>.dependsOn` | Workers à déployer avant celui-ci (binding de service) ; `rc deploy all` respecte cet ordre |
| `infisical.projectId` | identifiant (UUID) du projet Infisical qui porte les secrets ; obligatoire, non secret. `rc secrets:pull` et `rc secrets:push` le lisent |
| `infisical.environments` | slug de l'environnement Infisical par clé d'environnement rc. Par défaut : `dev` → `dev`, `production` → `prod`, toute autre clé → la même clé. Un client d'un produit mono-tenant (`"acme"`) pointe vers `"<projet>-acme"` |
| `sentry.org` | slug de l'organisation Sentry de l'entité ; lu par `rc sentry:sourcemaps` |
| `sentry.url` | région Sentry, `https://de.sentry.io/` par défaut |
| `sentry.projects.<app>` | slug du projet Sentry de chaque app (clé de `apps`), cible de ses source maps |
| `devEnvFiles[]` | fichiers écrits par `rc secrets:pull` depuis l'environnement `dev` ; `include` filtre les clés par motif glob |
| `envAliases` | noms qu'un framework impose, tirés d'une seule clé d'Infisical : `{ "PUBLIC_TURNSTILE_SITE_KEY": "TURNSTILE_SITE_KEY" }`. Infisical ne garde que la clé source ; `rc secrets:pull`, `rc secrets:push` et `projectSecrets()` ajoutent l'alias, et la source l'emporte sur un alias resté dans Infisical. Un alias et sa source ne sont jamais signalés comme poussés sur aucun Worker |
| `build.vars`, `build.public[]`, `build.secrets[]` | variables de build Workers Builds de tous les Workers, écrites par `rc secrets:push` en production : `vars` porte des valeurs publiques versionnées, `public` des clés lues dans Infisical (alias d'`envAliases` compris) écrites en clair, `secrets` des clés lues dans Infisical écrites en secret. Une clé de `public` ou `secrets` vide ou absente d'Infisical arrête le push |
| `apps.<nom>.build` | la même chose pour un seul Worker ; ses valeurs l'emportent sur celles de `build` |
| `apps.<nom>.optionalSecrets[]` | secrets facultatifs que `rc secrets:push` envoie à ce Worker quand Infisical leur donne une valeur (en plus de `secrets.required`) |
| `apps.<nom>.localOnlyBindings[]` | bindings du niveau local qu'aucun déploiement ne déclare (base d'un site de démonstration) : `rc check:deploy-config` ne les exige pas dans `env.<nom>` et refuse qu'un déploiement les déclare |
| `devEnvFiles[].exclude` | motifs glob des clés à ne pas écrire dans ce fichier |
| `devEnvFiles[].generate` | clés générées sur le poste si elles n'ont pas de valeur (`BETTER_AUTH_SECRET`) |
| `naming.legacy[]` | noms de ressources existants hors convention, tolérés par `rc check:naming` |
| `naming.externalWorkers[]` | Workers d'un autre projet qu'un binding de service peut viser (l'admin d'un produit mono-tenant, pour le site d'un de ses clients) |
| `naming.clients` | préfixe de chaque environnement client d'un produit mono-tenant (`{ "<clé env>": "<pfx>" }`) |

| `prisma.dir` | workspace du schéma et des clients générés, `packages/db` par défaut ; lu par `rc check:prisma-client` et `rc check:prisma-patch` |
| `prisma.schema` | schéma Prisma relatif à `dir`, `prisma/schema.prisma` par défaut |
| `prisma.clients[]` | dossiers des clients commités relatifs à `dir`, `src/generated/prisma` et `src/generated/prisma-cloudflare` par défaut |
| `prisma.stamp` | fichier du sceau des entrées relatif à `dir` (`src/generated/.prisma-inputs.sha256`) ; absent, aucun sceau n'est vérifié et `--write` est refusé |
| `prisma.runtimePatch.markers[]` | chaînes que le runtime edge patché contient et que l'original n'a pas ; requis par `rc check:prisma-patch` |
| `prisma.runtimePatch.specifier`, `.hint` | module du runtime (`@prisma/client/runtime/wasm-compiler-edge.mjs` par défaut) et consigne ajoutée au message d'échec |
| `i18n.messages` | dossier des sources `<locale>/<espace>/index.json`, `packages/i18n/messages` par défaut ; lu par `rc i18n:merge` |
| `i18n.locales[]` | langues fusionnées (`["en", "fr"]`) |
| `i18n.outputs[]` | `{ path, include?, exclude? }` : dossier écrit (`messages-<locale>.json`) et espaces de noms retenus (`include` dans cet ordre, ou tous sauf `exclude`) |
| `i18n.extraSources[]` | `{ directory, namespace? }` : catalogue `<directory>/<locale>.json` d'un kit, fusionné dans `namespace` (à la racine sans lui) |
| `database.provider` | `neon` (Postgres) ou `d1` (Cloudflare D1) ; active `rc db:*` et la préparation de la base par `rc dev` |
| `database.envFile` | fichier env local où `rc db:env` écrit les chaînes de connexion de dev, `.env.local` par défaut |
| `database.migrate` | `{ command, cwd }` qui applique les migrations ; défaut `neon` : `bun x prisma migrate deploy` dans `packages/db`, défaut `d1` : `wrangler d1 migrations apply <binding> --local` (ou `--remote --env production`) dans le dossier de `d1.app` |
| `database.seed` | `{ command, cwd }` du seed, lancé par `rc db:seed` avec `DATABASE_URL`, `APP_ENV` et `RC_DATABASE_TARGET` (`local` ou `production`) |
| `database.neon.production.projectId` | identifiant du projet Neon de production (non secret), seule source de la chaîne `--production` |
| `database.neon.production.projectName` | nom du projet Neon de production, à taper pour confirmer une commande `--production` |
| `database.neon.production.endpointId` | compute de la branche `main` de production (`ep-…`) : `--production` refuse tout autre compute et le garde local refuse une `DATABASE_URL` qui le vise |
| `database.neon.devProjectName` | projet Neon de dev, `<production.projectName>-dev` par défaut |
| `database.neon.featureBranchTtlDays` | durée de vie d'une branche `feature/*`, 14 jours par défaut |
| `database.d1.app`, `database.d1.binding` | app qui déclare la base D1 et nom de son binding (`DB`) |

Surcharges par poste : `INFISICAL_PROJECT_ID` (projet Infisical), `INFISICAL_ENV_<ENV>` (environnement Infisical, par exemple `INFISICAL_ENV_PRODUCTION=prod-perso`), `INFISICAL_PLATFORM_PROJECT_ID` (projet partagé des jetons `CLI_…`, « React Consulting - Shared » par défaut).

## Bases de données

Un projet a toujours deux bases séparées :

- **Production** : un projet Neon à la seule branche `main` (ou la base D1 de l'environnement `production`).
- **Dev** : un autre projet Neon, `<production>-dev`. Sa branche `main` porte le schéma et le seed de base et reste réservée à une future préproduction ; personne ne la vise depuis un poste. La branche `development`, enfant de `main`, sert au poste sur la branche git `main` ; toute autre branche git obtient `feature/<branche>`, enfant de `development`, qui expire au bout de `featureBranchTtlDays` jours.

`rc dev` prépare la base avant les services (`rc db:env` puis `rc db:migrate`). Les commandes de production (`rc db:migrate --production`, `rc db:seed --production`) exigent un terminal, font taper le nom du projet de production et lisent la chaîne par `neonctl` sur `database.neon.production`, jamais depuis le fichier env : aucune chaîne de production n'est stockée sur le poste. Les données de référence (boîtes mail, rôles…) ne passent jamais par ce seed : elles sont insérées par une migration SQL jouée au déploiement (règle « Données de référence » de `rules/stack.md`).

```jsonc
"database": {
  "provider": "neon",
  "seed": { "command": ["bun", "prisma/seed.ts"], "cwd": "apps/api" },
  "neon": {
    "production": {
      "projectId": "little-river-19152729",
      "projectName": "contoso-immo",
      "endpointId": "ep-late-art-ba06tlzi"
    }
  }
}
```
