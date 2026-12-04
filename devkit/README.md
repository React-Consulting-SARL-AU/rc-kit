# `rc` : la CLI de rc-kit

`rc` regroupe l'outillage commun des projets React Consulting : secrets Infisical, déploiement Cloudflare vérifié, contrôles de nommage et de configuration Wrangler, audit de conformité et création de projet. Elle lit le `rc.config.json` à la racine du projet (contrat : [`docs/rc-config.md`](../docs/rc-config.md), schéma : [`schema/rc.config.schema.json`](../schema/rc.config.schema.json)).

## Installation

Dans le `package.json` racine du projet :

```jsonc
{
  "devDependencies": {
    // rc-kit cloné sous le nom _rc-kit à côté du projet : modifications visibles tout de suite
    "@rc/kit": "link:../_rc-kit",
  },
  "scripts": {
    "dev": "rc op:sync && turbo run dev",
    "lint": "rc check:naming && rc check:deploy-config && vp lint && vp fmt --check",
    "deploy": "rc deploy all",
    "secrets:push": "rc secrets:push",
    "secrets:check": "rc secrets:check",
  },
}
```

Puis `bun install` : le binaire `rc` est disponible dans les scripts et par `bunx rc`. Toujours `link:`, jamais `file:` : avec Bun, `file:` sur un dossier copie tout rc-kit (`.git` et `template/` compris) dans `node_modules`, et les modifications de rc-kit ne se voient plus.

### Sur une nouvelle machine (macOS, Linux, Windows)

rc-kit et les projets sont clonés côte à côte, dans n'importe quel dossier parent (`~/Projets`, `/home/<user>/code`, `C:\code`) :

```bash
git clone git@github.com:React-Consulting-SARL-AU/rc-kit.git _rc-kit
```

```bash
git clone git@github.com:React-Consulting-SARL-AU/<projet>.git
```

```bash
cd <projet> && bun install && bunx rc doctor
```

Mettre rc-kit à jour : `git pull` dans `_rc-kit`, rien d'autre (le lien suit le clone). `rc` refuse de tourner quand le clone est plus ancien que la clé `kit` de `rc.config.json`.

Options communes à toutes les commandes :

| Option | Rôle |
|---|---|
| `--config <chemin>` | `rc.config.json` à lire (défaut : `<root>/rc.config.json`) |
| `--root <dossier>` | racine du projet (défaut : dossier courant) |
| `-h`, `--help` | aide générale, ou d'une commande (`rc deploy --help`) |

### Migrer un projet vers Infisical (rc-kit 0.3.0)

1. `"kit": ">=0.3.0"` dans `rc.config.json`.
2. Remplacer la clé `onePassword` par `"infisical": { "projectId": "<uuid>" }` ; `environments` n'est à écrire que pour un nom d'environnement différent de `dev` → `dev` et `production` → `prod`.
3. Reporter dans le projet Infisical les clés de `.dev.vars.example` et `.env.example` (environnements `dev` et `prod`), puis supprimer `op.config.json` et les gabarits `.env.*.tpl`.
4. `bunx rc doctor` puis `bunx rc audit` : les points « Configuration rc » et « Scripts et secrets » doivent passer.

## Commandes

### `rc op:sync`

Écrit les secrets de l'environnement `dev` du projet Infisical (`infisical.projectId`) dans les fichiers locaux. `infisical export --projectId <id> --env dev --format json --silent` renvoie un champ par clé, en `UPPER_SNAKE_CASE` ; une valeur vide veut dire « non défini ». Chaque entrée de `devEnvFiles[]` reçoit les clés filtrées par `include` / `exclude` (motifs glob), fusionnées dans le fichier existant (les autres lignes et les commentaires restent). Les clés de `generate` sont créées sur le poste (32 octets aléatoires en base64) quand elles n'ont pas encore de valeur, par exemple `BETTER_AUTH_SECRET`.

Sans la CLI `infisical` ou sans session (`infisical login`), `rc op:sync` affiche un avis et sort en 0 : les fichiers déjà présents restent tels quels, `bun run dev` démarre quand même.

Le nom `op:sync` est hérité de l'ancien coffre : il est gardé pour ne pas casser les scripts `bun run dev`, mais il lit Infisical.

### Clonage automatique de rc-kit

Un projet déclare `"preinstall": "bun scripts/ensure-rc-kit.ts"` et `"postinstall": "bun scripts/ensure-rc-kit.ts link"`, avec le script copié de `template/scripts/ensure-rc-kit.ts` (`rc audit` vérifie qu'il est identique au modèle). Si le dossier visé par `"@rc/kit": "link:…"` est absent, `bun install` clone rc-kit : en HTTPS (rc-kit est public), sinon en SSH. Le repli sur un jeton `RC_KIT_TOKEN` (variable d'environnement ou Infisical) ne sert plus depuis que le dépôt est public. Le script ne fait jamais échouer l'installation par lui-même.

Bun résout les liens avant `preinstall` : la toute première installation après le clonage relie `node_modules/@rc/kit` dans `postinstall`, mais Bun peut finir sur « Failed to install 1 package ». Un second `bun install` sort en 0.

### Jeton Infisical par projet

Si la racine du projet contient un fichier `.infisical-token`, `rc` lit son contenu (espaces et retours à la ligne retirés) et le passe à la CLI dans la variable `INFISICAL_TOKEN`, pour cette seule commande. Sans fichier, `rc` utilise la session `infisical login`. Le fichier doit être ignoré par git : `rc audit` vérifie qu'il figure dans `.gitignore` et qu'il n'est pas suivi, et `rc` refuse de l'utiliser s'il est suivi. Le jeton n'est jamais affiché.

```bash
rc op:sync
INFISICAL_PROJECT_ID=<autre-uuid> rc op:sync
```

```jsonc
"devEnvFiles": [
  { "path": "apps/admin/.dev.vars", "exclude": ["PUBLIC_*"], "generate": ["BETTER_AUTH_SECRET"] },
  { "path": "apps/web/.env", "include": ["PUBLIC_*"] }
]
```

Les gabarits `.env.*.tpl` ne servent plus : Infisical fait foi, et les clés attendues sont celles de `.dev.vars.example` et `.env.example`.

### `rc secrets:push <app|all> [env] [--dry-run] [--prune]`

Pousse les secrets d'un déploiement (`production` par défaut) sur le Worker de l'app, par `wrangler secret bulk` sur l'entrée standard : aucune valeur sur le disque ni dans l'historique du shell. Les secrets sont lus dans l'environnement Infisical de `env` (`production` → `prod`, voir `infisical.environments` dans [`docs/rc-config.md`](../docs/rc-config.md)).

```bash
rc secrets:push admin --dry-run
rc secrets:push admin production
rc secrets:push all staging
```

#### Quels champs partent sur quel Worker

L'environnement Infisical du déploiement peut servir plusieurs Workers. Chaque Worker reçoit :

1. **les clés de `secrets.required`** de son niveau Wrangler (`env.<env>` du `wrangler.jsonc` de l'app, ou le niveau haut pour un `wrangler.jsonc` sans bloc `env`) ;
2. **plus les clés de `apps.<app>.optionalSecrets`** de `rc.config.json`, seulement quand Infisical leur donne une valeur (secret facultatif : clé d'API d'un service optionnel, jeton activé plus tard).

Rien d'autre : un secret d'Infisical qu'aucune de ces listes ne nomme n'est jamais envoyé (`rc secrets:push all` les liste pour repérer un oubli). Une clé requise vide ou absente d'Infisical arrête tout **avant le moindre envoi**, pour tous les Workers demandés.

`--prune` supprime en plus les secrets présents sur le Worker qu'aucune des deux listes ne nomme (Infisical redevient la seule source). Désactivé par défaut : un secret posé à la main pendant un incident ne doit pas disparaître au prochain push.

```jsonc
"apps": {
  "admin": { "path": "apps/admin", "optionalSecrets": ["WHATSAPP_ACCESS_TOKEN", "SITE_BUILD_API_TOKEN"] }
}
```

Surcharges par poste : `INFISICAL_PROJECT_ID`, `INFISICAL_ENV_<ENV>` (`INFISICAL_ENV_PRODUCTION`, `INFISICAL_ENV_STAGING`…).

### `rc secrets:check [env]`

Compare `secrets.required` de chaque app aux secrets présents sur son Worker (`wrangler secret list`). Échoue si un secret manque, et aussi si la liste est illisible (CLI non connectée, mauvais compte) : un contrôle qui ne peut pas conclure ne passe pas.

```bash
rc secrets:check
rc secrets:check staging
```

### `rc deploy <app|all> [env] [--dry-run]`

Déploie un Worker sans jamais envoyer un build fait pour une autre cible :

1. lit `env.<env>.name` dans le `wrangler.jsonc` de l'app (ou le niveau haut si le fichier n'a pas de bloc `env`) ;
2. refuse les ids factices (zéros) hors `--dry-run` ;
3. lance `bun run build` dans l'app avec `CLOUDFLARE_ENV=<env>` (si le Worker vit dans un `env`) ;
4. **build Vite** (TanStack Start, Astro avec `@astrojs/cloudflare`) : vérifie que `dist/server/wrangler.json` vient d'être réécrit, que son `name` est le Worker attendu et son `targetEnvironment` le bon, et que `.wrangler/deploy/config.json` pointe bien vers ce fichier, puis `wrangler deploy` (sans `--env`, la configuration construite fixe déjà la cible) ;
5. **Worker sans build Vite** (Worker simple, Astro statique servi par un Worker maison) : `wrangler deploy --config wrangler.jsonc --env <env>`.

`all` déploie toutes les apps dans l'ordre de `apps.*.dependsOn` (les cibles des bindings de service d'abord). `--dry-run` construit et vérifie, puis lance `wrangler deploy --dry-run`.

```bash
rc deploy admin --dry-run
rc deploy all
rc deploy web staging
```

### `rc check:naming`

Applique [`rules/cloudflare.md`](../rules/cloudflare.md) à chaque `wrangler.jsonc` déclaré dans `apps`, à tous les niveaux : le niveau haut est le local (`-local`), `env.production` → `-prod`, `env.staging` → `-staging`, `env.dev` → `-dev`, toute autre clé est un déploiement client avec son propre préfixe (déclaré dans `naming.clients`, sinon déduit du nom du Worker). Un fichier sans bloc `env` est lu comme un seul niveau déployé (suffixe du nom du Worker, `-prod` par défaut).

Contrôles : nom du Worker (`<pfx>-<rôle>-<env>`, le rôle étant la clé de l'app), D1 `database_name` (et `database_id` local), R2 `bucket_name`, `id` KV local non hexadécimal, queues (producteurs, consommateurs, dead letter queues), workflows, index Vectorize, AI Gateway et buckets cités dans les `vars` (`*_GATEWAY_ID`, `*_BUCKET_NAME`), cibles des bindings de service et `script_name`, bindings en `UPPER_SNAKE_CASE`, suffixes `_RATE_LIMITER` / `_WORKFLOW` / `_QUEUE`, classes en PascalCase, `account_id` présent, de 32 caractères hexadécimaux et identique pour tous les Workers du projet. Chaque écart vient avec le nom attendu. Les noms de `naming.legacy` sont tolérés. Code de sortie 1 sur un écart.

```bash
rc check:naming
```

Les règles sont aussi exposées en fonctions pures : `import { checkWranglerNaming } from "@rc/kit/naming"`.

### `rc check:deploy-config [--strict]`

Un environnement Wrangler n'hérite ni des `vars` ni des bindings. Erreur quand un `env.<nom>` ne redéclare pas une var non vide, une clé de `secrets.required` ou un binding du niveau local, ou n'a pas de `name`. Avertissement pour une clé vide en local (slot optionnel) qui n'est ni une var, ni un secret requis, ni dans `optionalSecrets`, pour ce qu'un déploiement déclare sans le local, et pour un fichier sans bloc `env`. `--strict` transforme les ids factices des déploiements en erreurs. Un binding listé dans `apps.<app>.localOnlyBindings` de `rc.config.json` n'est pas exigé dans les déploiements, et un déploiement qui le déclare est une erreur.

```bash
rc check:deploy-config --strict
```

### `rc audit [--format md|text] [--output <fichier>]`

Rapport de conformité aux règles rc-kit, groupé par thème, avec un correctif précis par point en échec : `rc.config.json` présent et valide, import des règles dans `CLAUDE.md` (ou `AGENTS.md`), dépendance `@rc/kit`, `infisical.projectId` renseigné et clé `onePassword` retirée, `op.config.json` et gabarits `.env.*.tpl` supprimés, pas de Biome / Ultracite, Vite+ avec le preset, pas de Drizzle, Prisma dans `packages/db`, `@base-ui/react` et registre `@rc` dans les workspaces qui ont `src/components/ui`, pas de Radix / Floating UI, pas de script local qui doublonne `rc`, puis les résultats de `check:naming` et `check:deploy-config`, et les scripts Workers Builds de chaque app (`build:cloudflare`, `deploy:cloudflare`, `upload:cloudflare`, `scripts/on-workers-ci.ts` identique au modèle). Code de sortie 1 si un point échoue (les avertissements ne comptent pas).

```bash
rc audit
rc audit --format text
rc audit --output docs/conformity/audit.md
```

### `rc doctor [--fetch]`

Vérifie le poste, à lancer après avoir cloné un projet sur une nouvelle machine : Bun 1.4.4 ou plus, clone `_rc-kit` à côté du projet, `@rc/kit` en `link:../_rc-kit` et `node_modules/@rc/kit` qui pointe dessus, `rc.config.json` valide et clé `kit` satisfaite, import des règles par un chemin relatif qui mène à un fichier, `.gitattributes` en LF, CLI `infisical` installée et session ouverte, `neonctl` connecté quand `database.provider` vaut `neon`, retard du clone sur sa branche distante (`--fetch` interroge GitHub d'abord). Sort en 1 si un point bloque ; les avertissements (`!`) ne bloquent pas.

```bash
bunx rc doctor
bunx rc doctor --fetch
```

### `rc registry [--port <port>]`

Sert le registre `@rc` du clone `_rc-kit` sur `http://127.0.0.1:4873/r/{name}.json`, l'URL que déclarent les `components.json`. À laisser tourner dans un terminal pendant `bunx shadcn@latest add @rc/<nom>`.

### `rc new <dossier> --name <slug> --prefix <pfx> --account-id <id> [--no-install]`

Crée un projet depuis `rc-kit/template`, depuis le dossier qui contient `_rc-kit` et les projets :

```bash
bun _rc-kit/devkit/cli.ts new contoso-mode --name contoso-mode --prefix gfa --title "Contoso Mode" --account-id 0123456789abcdef0123456789abcdef
bun _rc-kit/devkit/cli.ts new client-x --name client-x --prefix cx1 --account paperlessia --account-id fedcba9876543210fedcba9876543210
```

Copie le modèle sans `node_modules`, `.turbo`, `.wrangler`, `dist`, `.output`, `.tanstack`, `bun.lock` ni secrets locaux (`.dev.vars`, `.env*` hors `.example`), puis remplace les jetons : préfixe `tpl-` des ressources, scope `@tpl/`, slug `rc-template`, titre `RC Template`, `account_id` par `--account-id` (ou `CLOUDFLARE_ACCOUNT_ID`). La dépendance `@rc/kit` devient `link:../_rc-kit` (chemin relatif vers rc-kit, ou `--kit-spec`), l'import des règles du CLAUDE.md suit le même chemin et `rc.config.json` reçoit `"kit": ">=<version de rc-kit>"`. Refuse un `account_id` mal formé et un dossier non vide. Lance enfin `bun install` puis `bun run format` dans le nouveau dossier (les remplacements changent la longueur des lignes : le projet passe `bun run lint` tout de suite) ; `--no-install` saute ces deux étapes et affiche les commandes à lancer. L'unicité du préfixe se vérifie à la main avant.

### `rc dev [service|préréglage ...] [--no-db] [--no-bootstrap]`

Démarre les services de développement déclarés dans `dev.targets` (voir [`docs/rc-config.md`](../docs/rc-config.md)). Sans argument, dans un terminal, un menu propose les services : `↑↓` pour naviguer, `espace` pour cocher, `a` pour tout cocher, `1`-`9` pour un préréglage, `entrée` pour lancer, `q` pour quitter. Le dernier choix est présélectionné (`.turbo/dev-selection.json`). Les services lancés avec un autre (`companions`) démarrent avec lui. Le menu affiche l'`url` de chaque service pour ouvrir l'ensemble d'un coup. Avec des arguments, ou hors terminal, pas de menu : les noms sont des services ou des préréglages, hors terminal c'est `defaultPreset` (sinon tous les services).

Avec une clé `database`, `rc dev` prépare d'abord la base de dev (`rc db:env` puis `rc db:migrate`) ; un échec est signalé sans bloquer les services, `--no-db` saute l'étape. `dev.bootstrap` tourne ensuite, avant les services ; `--no-bootstrap` le saute. Les services sont lancés par `turbo run dev --filter=./<path>` : turbo doit être installé à la racine (`node_modules/.bin/turbo`, `turbo.exe` sous Windows). `NO_COLOR` retire les couleurs.

Un service hébergé (`host`) ne démarre pas de processus à lui : `rc dev` lance son hôte et lui passe la liste des services hébergés dans `RC_DEV_HOSTED` (séparés par des virgules), que le script `dev` de l'hôte lit pour les exécuter dans son propre processus (plusieurs Workers dans un même `wrangler dev`, environ 1 Go de RAM épargné par Worker). La tâche Turbo `dev` du projet déclare `RC_DEV_HOSTED` dans `passThroughEnv`.

```bash
rc dev
rc dev web
rc dev app api --no-bootstrap
```

### `rc db:env [branche-git]`

Écrit dans `database.envFile` (`.env.local`, créé depuis `.env.example` du même dossier s'il manque) les chaînes de la branche Neon de dev qui correspond à la branche git : `development` pour `main` ou `master`, `feature/<branche>` sinon, créée depuis `development` par `neonctl` avec une date d'expiration. Une branche archivée est acceptée (elle se réveille à la première connexion). Écrit `APP_ENV=local`, `DATABASE_URL` (poolée), `DATABASE_URL_UNPOOLED`, `NEON_BRANCH`, `NEON_PROJECT_ID` et `NEON_PROJECT_NAME`, sans toucher aux autres clés. Demande `neonctl auth`. Sans effet avec `provider: "d1"`.

### `rc db:migrate [--production]` et `rc db:seed [--production]`

Lancent `database.migrate` ou `database.seed` avec `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `APP_ENV` et `RC_DATABASE_TARGET`, plus `ENVIRONMENT=production` avec `--production` (le code partagé avec les Workers se croit sinon en local). Tant que la base répond qu'elle est injoignable (`P1001`, réveil d'une branche Neon), la commande est relancée, six fois au plus.

- Sans option : la base de dev du fichier env, après le garde de `rc db:guard`.
- `--production` : terminal interactif obligatoire, nom du projet de production à taper, chaîne directe de la branche `main` de `database.neon.production.projectId` lue par `neonctl` et comparée à `endpointId`. Avec D1 : `wrangler d1 migrations apply --remote --env production`.

```bash
rc db:migrate
rc db:migrate --production
rc db:seed --production
```

### `rc db:guard`

Refuse (code 1) un fichier env local qui viserait la production : `APP_ENV` différent de `local`, `DATABASE_URL` absente, `NEON_BRANCH=main`, projet ou compute de production. À placer devant les commandes destructives du projet (`rc db:guard && prisma migrate dev`).

### `rc db:branch --delete [branche-git]`

Supprime la branche `feature/*` de la branche git (la courante par défaut). Refuse `development` et `main`.

### Passerelle de dev (`@rc/kit/dev-gateway`)

`createDevGateway({ upstreamPorts, resolve })` transmet les requêtes HTTP et les WebSockets vers le service que `resolve(request)` désigne, avec le chemin à lui donner (`{ upstream, path }`). Le projet garde ses règles de routage ; le kit fournit le transport, les en-têtes `x-forwarded-*` et la page 502 quand le service ne répond pas. `listenDevGateway({ gateway, port, name })` écoute sur `127.0.0.1` et `::1` et sort en 1 avec un message clair si le port est pris.

## Preset Vite+

`@rc/kit/vite-plus` fournit la configuration Oxfmt / Oxlint commune (pas de point-virgule, guillemets doubles, `trailingComma: "es5"`, 80 colonnes, ignore des sorties de build, des fichiers générés et des migrations).

```ts
// vite.config.ts à la racine du projet
import { defineConfig } from "vite-plus"
import { rcFmt, rcLint, staged } from "@rc/kit/vite-plus"

export default defineConfig({
  staged,
  fmt: rcFmt({ ignorePatterns: ["apps/mobile/ios"] }),
  lint: rcLint({
    ignorePatterns: ["apps/mobile/ios"],
    rules: { "typescript/no-explicit-any": "error" },
    overrides: [{ files: ["packages/api/**"], rules: { "react-hooks/rules-of-hooks": "off" } }],
  }),
})
```

`rcFmt(options)` et `rcLint(options)` ajoutent `ignorePatterns`, `rules` et `overrides` à ceux du preset ; les autres options remplacent celles du preset. `staged` (aussi export par défaut) lance `vp check --fix` sur les fichiers indexés.

## Développement de rc-kit

```bash
bun install
bun run lint
bun run check:types
bun test devkit
bun devkit/cli.ts --help
```

La CI (`.github/workflows/ci.yml`) rejoue lint, types et tests sur Ubuntu, macOS et Windows, puis génère un projet avec `rc new` et le vérifie (lint, types, tests, build, `rc doctor`) sur les trois systèmes. Code portable : règle « Portable sur macOS, Linux et Windows » de `rules/code.md`.
