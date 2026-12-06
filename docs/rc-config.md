# `rc.config.json`

Un fichier à la racine de chaque projet, lu par la CLI `rc`. Il remplace `op.config.json` et la clé `onePassword` de rc-kit 0.2.x : depuis la version 0.3.0, la clé `infisical` est obligatoire. Il ne contient que des noms et des identifiants, jamais une valeur secrète.

```jsonc
{
  "$schema": "./node_modules/@react-consulting/kit/schema/rc.config.schema.json",
  "project": "contoso-immo",
  "kit": ">=0.3.0",
  "prefix": "gio",
  "account": "react-consulting",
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
    "org": "react-consulting-sarl-au-0x",
    "projects": { "admin": "gio-admin", "web": "gio-web" }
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

| Clé | Rôle |
|---|---|
| `project` | slug du projet |
| `kit` | version de rc-kit attendue, en plage semver (`>=0.3.0`) ; `rc` refuse de tourner avec un kit installé plus ancien et demande de mettre `@react-consulting/kit` à jour |
| `prefix` | préfixe Cloudflare de 3 lettres, unique sur tous les comptes |
| `account` | `react-consulting` (React Consulting SARL AU) ou `paperlessia` (Paperlessia SARL) ; `rc check:naming` vérifie que chaque `wrangler.jsonc` déclare un `account_id` valide, le même pour tous les Workers du projet |
| `apps.<nom>.path` | dossier du Worker (contient `wrangler.jsonc`) ; le rôle du Worker est le nom de la clé (`admin`, `web`, `api`…) |
| `apps.<nom>.dependsOn` | Workers à déployer avant celui-ci (binding de service) ; `rc deploy all` respecte cet ordre |
| `infisical.projectId` | identifiant (UUID) du projet Infisical qui porte les secrets ; obligatoire, non secret. `rc op:sync` et `rc secrets:push` le lisent |
| `infisical.environments` | slug de l'environnement Infisical par clé d'environnement rc. Par défaut : `dev` → `dev`, `production` → `prod`, toute autre clé → la même clé. Un client d'un produit mono-tenant (`"acme"`) pointe vers `"<projet>-acme"` |
| `sentry.org` | slug de l'organisation Sentry de l'entité ; lu par `scripts/upload-sourcemaps.ts` |
| `sentry.url` | région Sentry, `https://de.sentry.io/` par défaut |
| `sentry.projects.<app>` | slug du projet Sentry de chaque app (clé de `apps`), cible de ses source maps |
| `devEnvFiles[]` | fichiers écrits par `rc op:sync` depuis l'environnement `dev` ; `include` filtre les clés par motif glob |
| `apps.<nom>.optionalSecrets[]` | secrets facultatifs que `rc secrets:push` envoie à ce Worker quand Infisical leur donne une valeur (en plus de `secrets.required`) |
| `apps.<nom>.localOnlyBindings[]` | bindings du niveau local qu'aucun déploiement ne déclare (base d'un site de démonstration) : `rc check:deploy-config` ne les exige pas dans `env.<nom>` et refuse qu'un déploiement les déclare |
| `devEnvFiles[].exclude` | motifs glob des clés à ne pas écrire dans ce fichier |
| `devEnvFiles[].generate` | clés générées sur le poste si elles n'ont pas de valeur (`BETTER_AUTH_SECRET`) |
| `naming.legacy[]` | noms de ressources existants hors convention, tolérés par `rc check:naming` |
| `naming.externalWorkers[]` | Workers d'un autre projet qu'un binding de service peut viser (l'admin Vitibo `vtb-admin-<env>` pour un site client) |
| `naming.clients` | préfixe de chaque environnement client d'un produit mono-tenant (`{ "<clé env>": "<pfx>" }`) |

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

Surcharges par poste : `INFISICAL_PROJECT_ID` (projet Infisical), `INFISICAL_ENV_<ENV>` (environnement Infisical, par exemple `INFISICAL_ENV_PRODUCTION=prod-perso`).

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
