# `rc` : la CLI du kit

`rc` regroupe l'outillage commun des projets : secrets Infisical, déploiement Cloudflare vérifié, build Workers (migrations, source maps), contrôles de nommage, de configuration Wrangler, de bundle, de client Prisma et de message de commit, fusion des catalogues i18n, audit de conformité, migration et création de projet. Elle lit le `rc.config.json` à la racine du projet (contrat : [`docs/rc-config.md`](../docs/rc-config.md), schéma : [`schema/rc.config.schema.json`](../schema/rc.config.schema.json)).

## Installation

Dans le `package.json` racine du projet :

```jsonc
{
  "devDependencies": {
    "@react-consulting/rc-kit": "^0.17.0",
  },
  "scripts": {
    "dev": "rc dev",
    "dev:prepare": "rc secrets:pull && bun scripts/bootstrap-local.ts",
    "lint": "rc check:naming && rc check:deploy-config && vp lint && vp fmt --check",
    "deploy": "rc deploy all",
    "secrets:push": "rc secrets:push",
    "secrets:check": "rc secrets:check",
  },
}
```

Puis `bun install` : le binaire `rc` est disponible dans les scripts et par `bunx rc`. Le kit vient du registre npm, sans clone à côté du projet. Une app dont les scripts appellent `rc` (`build:cloudflare`) déclare aussi `@react-consulting/rc-kit` dans ses `devDependencies` : l'installation filtrée de Workers Builds ne lui donne pas le `rc` de la racine. Pour modifier le kit en local, voir « Modifier le kit » dans le [README du kit](../README.md) (`bun link`).

### Sur une nouvelle machine (macOS, Linux, Windows)

Seul le projet est cloné, dans n'importe quel dossier (`~/Projets`, `/home/<user>/code`, `C:\code`) :

```bash
git clone <url du dépôt du projet>
```

```bash
cd <projet> && bun install && bunx rc doctor
```

Mettre le kit à jour : changer la version de `@react-consulting/rc-kit` dans le `package.json` du projet puis `bun install`. `rc` refuse de tourner quand la version installée est plus ancienne que la clé `kit` de `rc.config.json`.

Options communes à toutes les commandes :

| Option | Rôle |
|---|---|
| `--config <chemin>` | `rc.config.json` à lire (défaut : `<root>/rc.config.json`) |
| `--root <dossier>` | racine du projet (défaut : le premier dossier qui contient `rc.config.json` en remontant depuis le dossier courant) |
| `-h`, `--help` | aide générale, ou d'une commande (`rc deploy --help`) |

### Migrer un projet depuis l'ancien clone voisin

Un projet qui déclare encore `"@rc/kit": "link:../_rc-kit"` passe au paquet npm en une commande :

```bash
bunx @react-consulting/rc-kit kit:migrate --dry-run
bunx @react-consulting/rc-kit kit:migrate
bun install && bun run lint:fix && bun run lint && bun run check:types && bun run test
```

Voir [`rc kit:migrate`](#rc-kitmigrate---dry-run).

## Commandes

### `rc secrets:pull`

Écrit les secrets de l'environnement `dev` du projet Infisical (`infisical.projectId`) dans les fichiers locaux. `infisical export --projectId <id> --env dev --format json --silent` renvoie un champ par clé, en `UPPER_SNAKE_CASE` ; une valeur vide veut dire « non défini ». Chaque entrée de `devEnvFiles[]` reçoit les clés filtrées par `include` / `exclude` (motifs glob), fusionnées dans le fichier existant (les autres lignes et les commentaires restent). Les clés de `generate` sont créées sur le poste (32 octets aléatoires en base64) quand elles n'ont pas encore de valeur, par exemple `BETTER_AUTH_SECRET`.

Sans la CLI `infisical` ni aucun accès (voir ci-dessous), `rc secrets:pull` affiche un avis et sort en 0 : les fichiers déjà présents restent tels quels, `bun run dev` démarre quand même. Un appel sans réponse est abandonné après 60 s.

### Accès à Infisical

`rc` essaie, dans cet ordre :

1. **`.infisical-token`** à la racine du projet : une ligne, ignorée par git, passée à la CLI dans `INFISICAL_TOKEN` pour cette seule commande. `rc audit` vérifie qu'elle est dans `.gitignore`, et `rc` refuse un fichier suivi par git. Un jeton refusé (expiré) laisse la place à l'identité machine.
2. **L'identité machine** du poste (`INFISICAL_UNIVERSAL_AUTH_CLIENT_ID` et `INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET`, `INFISICAL_DOMAIN` si besoin) : un jeton neuf à chaque lecture, sans fichier ni navigateur. C'est le choix d'un serveur de dev, qui la fournit à tous ses projets.
3. **La session** `infisical login` (`~/.infisical/infisical-config.json`).

Sans aucun des trois, `rc` ne lance jamais `infisical export`, qui attendrait un login dans le navigateur. Le jeton n'est jamais affiché.

Un script du projet (seed, reprise de données, benchmark) lit ses secrets par le même chemin :

```ts
import { projectSecret, projectSecrets } from "@react-consulting/rc-kit/secrets"

const databaseUrl = projectSecret("DATABASE_URL", "production")
const devSecrets = projectSecrets("dev", { cwd: import.meta.dir })
```

Les deux lèvent une erreur explicite quand Infisical est injoignable ; jamais d'appel direct à la CLI `infisical` depuis un projet.

### Jetons de `rc` (`CLI_…`)

Les jetons propres à `rc` (`CLI_CLOUDFLARE_TOKEN` du compte React Consulting SARL AU, `CLI_EXPO_TOKEN`, `CLI_NPM_TOKEN`) vivent dans le projet Infisical partagé « React Consulting - Shared » (`133b438e-3e71-4752-8788-c1d844798427`, environnement `prod`), jamais copiés dans celui d'un produit : le poste ou l'identité machine en est membre (Viewer). `rc` lit chaque clé dans l'environnement, puis dans ce projet partagé, puis dans les secrets du projet (`prod`, ou l'environnement poussé par `rc secrets:push`), chaque projet au plus une fois par commande. `INFISICAL_PLATFORM_PROJECT_ID` remplace le projet partagé.

Quand `CLOUDFLARE_API_TOKEN` n'est pas posé, chaque appel de `wrangler` vers Cloudflare (`rc secrets:push`, `rc secrets:check`, `rc deploy`, `rc db:migrate` et `rc db:seed` en production avec D1) reçoit `CLI_CLOUDFLARE_TOKEN` en `CLOUDFLARE_API_TOKEN`, et l'`account_id` du `wrangler.jsonc` en `CLOUDFLARE_ACCOUNT_ID` s'il n'est pas déjà posé. Si le jeton est illisible, `wrangler` garde sa propre connexion (`wrangler login`), sans erreur. Le jeton n'est jamais affiché.

Un script du projet lit ces jetons par `cliSecret`, qui lève une erreur nommant chaque source essayée si la clé est introuvable :

```ts
import { cliSecret } from "@react-consulting/rc-kit/secrets"

const expoToken = cliSecret("CLI_EXPO_TOKEN")
```

```bash
rc secrets:pull
INFISICAL_PROJECT_ID=<autre-uuid> rc secrets:pull
```

```jsonc
"devEnvFiles": [
  { "path": "apps/admin/.dev.vars", "exclude": ["PUBLIC_*"], "generate": ["BETTER_AUTH_SECRET"] },
  { "path": "apps/web/.env", "include": ["PUBLIC_*"] }
]
```

Les clés attendues sont celles de `.dev.vars.example` et `.env.example`.

Un nom imposé par un framework (`PUBLIC_…`, `VITE_…`) ne se double pas dans Infisical : il se déclare dans `envAliases` et reçoit la valeur de sa clé source, partout où `rc` lit Infisical (`secrets:pull`, `secrets:push`, `projectSecrets()`). La source l'emporte sur un alias resté dans Infisical.

```jsonc
"envAliases": { "PUBLIC_TURNSTILE_SITE_KEY": "TURNSTILE_SITE_KEY" }
```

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

Les clés `CLI_…` d'Infisical (jetons de `rc`) ne partent jamais sur un Worker et ne sont jamais signalées.

#### Variables de build Workers Builds

En `production`, `rc secrets:push` écrit aussi les variables de build de chaque Worker (réglages de production de Workers Builds), déclarées dans `rc.config.json` : `build` pour tous les Workers, `apps.<app>.build` pour un seul, qui l'emporte.

- `vars` : valeurs publiques versionnées (`SKIP_DEPENDENCY_INSTALL`) ;
- `public` : clés lues dans Infisical, alias d'`envAliases` compris, écrites en clair (`PUBLIC_TURNSTILE_SITE_KEY`) ;
- `secrets` : clés lues dans Infisical, écrites en secret (`SENTRY_AUTH_TOKEN`).

```jsonc
"build": { "vars": { "SKIP_DEPENDENCY_INSTALL": "1" }, "secrets": ["SENTRY_AUTH_TOKEN"] },
"envAliases": { "PUBLIC_TURNSTILE_SITE_KEY": "TURNSTILE_SITE_KEY" },
"apps": {
  "web": { "path": "apps/web", "build": { "public": ["PUBLIC_TURNSTILE_SITE_KEY"] } }
}
```

Une clé de `public` ou `secrets` vide ou absente d'Infisical arrête tout avant le moindre envoi, comme un secret requis. Les variables présentes sur le Worker que `rc.config.json` ne déclare pas restent telles quelles et sont nommées. Elles servent au prochain build.

Le jeton Cloudflare (utilisateur, droits *Workers Builds Configuration : Edit* et *Workers Scripts : Read*) se lit dans `CLOUDFLARE_API_TOKEN`, sinon dans `CLI_CLOUDFLARE_TOKEN` (environnement, projet partagé « React Consulting - Shared », puis environnement Infisical poussé, voir « Jetons de `rc` ») ; le compte vient de l'`account_id` du `wrangler.jsonc`. Sans jeton, les secrets des Workers partent quand même, les variables de build sont sautées avec un message et la commande sort en 1. Un Worker non connecté à Workers Builds est refusé.

Surcharges par poste : `INFISICAL_PROJECT_ID`, `INFISICAL_ENV_<ENV>` (`INFISICAL_ENV_PRODUCTION`, `INFISICAL_ENV_STAGING`…), `INFISICAL_PLATFORM_PROJECT_ID`.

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

`all` déploie toutes les apps dans l'ordre de `apps.*.dependsOn` (les cibles des bindings de service d'abord). `--dry-run` construit et vérifie, puis lance `wrangler deploy --dry-run`. `wrangler deploy` (pas le build) reçoit le jeton Cloudflare partagé, voir « Jetons de `rc` ».

```bash
rc deploy admin --dry-run
rc deploy all
rc deploy web staging
```

### `rc ci:only <script> [arguments…]`

Lance `bun run <script>` dans le dossier courant seulement dans Workers Builds (`WORKERS_CI=1`) ; ailleurs, affiche qu'il est sauté et sort en 0. Sert aux migrations D1 appelées en tête de `build:cloudflare` : un build local ne migre jamais.

```jsonc
"build:cloudflare": "rc ci:only migrate:cloudflare && vp build && rc sentry:sourcemaps --app admin --directory dist/client --delete-maps"
```

### `rc sentry:sourcemaps --app <app> --directory <sortie> [--directory <sortie>] [--delete-maps]`

À la fin de `build:cloudflare`, depuis le dossier de l'app. Lit `sentry.org`, `sentry.url` (défaut `https://de.sentry.io/`) et `sentry.projects.<app>` de `rc.config.json`, lance `sentry-cli sourcemaps inject` puis `upload` sous la release du commit (`WORKERS_CI_COMMIT_SHA`, sinon `git rev-parse HEAD`). Sans `SENTRY_AUTH_TOKEN`, saute l'envoi en local et échoue dans Workers Builds (des erreurs de production illisibles valent un build rouge). `--delete-maps` supprime ensuite les `.map` du dossier, envoyées ou non : à mettre sur les assets publics. Demande `@sentry/cli` dans les dépendances de l'app.

### Aides de build (`@react-consulting/rc-kit/build`)

Pour `vite.config.ts` et `astro.config.ts` (JavaScript sans dépendance, chargeable par Node) :

- `resolveBuildCommitSha(cwd?)` : `WORKERS_CI_COMMIT_SHA`, sinon le commit git, sinon `null` ; à injecter en `__RC_BUILD_SHA__`.
- `readDeployedPublicEnv(appDir, prefix, env?)` : les `vars` non vides de l'environnement Wrangler construit (`CLOUDFLARE_ENV`) dont le nom commence par `prefix` (`VITE_`, `PUBLIC_`) ; Workers Builds n'a pas de `.env`.
- `publicEnvDefines(env, target?)` : ces valeurs en entrées `define` (`import.meta.env.<clé>`).

### `rc check:naming`

Applique [`rules/cloudflare.md`](../rules/cloudflare.md) à chaque `wrangler.jsonc` déclaré dans `apps`, à tous les niveaux : le niveau haut est le local (`-local`), `env.production` → `-prod`, `env.staging` → `-staging`, `env.dev` → `-dev`, toute autre clé est un déploiement client avec son propre préfixe (déclaré dans `naming.clients`, sinon déduit du nom du Worker). Un fichier sans bloc `env` est lu comme un seul niveau déployé (suffixe du nom du Worker, `-prod` par défaut).

Contrôles : nom du Worker (`<pfx>-<rôle>-<env>`, le rôle étant la clé de l'app), D1 `database_name` (et `database_id` local), R2 `bucket_name`, `id` KV local non hexadécimal, queues (producteurs, consommateurs, dead letter queues), workflows, index Vectorize, AI Gateway et buckets cités dans les `vars` (`*_GATEWAY_ID`, `*_BUCKET_NAME`), cibles des bindings de service et `script_name`, bindings en `UPPER_SNAKE_CASE`, suffixes `_RATE_LIMITER` / `_WORKFLOW` / `_QUEUE`, classes en PascalCase, `account_id` présent, de 32 caractères hexadécimaux et identique pour tous les Workers du projet. Chaque écart vient avec le nom attendu. Les noms de `naming.legacy` sont tolérés. Code de sortie 1 sur un écart.

```bash
rc check:naming
```

Les règles sont aussi exposées en fonctions pures : `import { checkWranglerNaming } from "@react-consulting/rc-kit/naming"`.

### `rc check:deploy-config [--strict]`

Un environnement Wrangler n'hérite ni des `vars` ni des bindings. Erreur quand un `env.<nom>` ne redéclare pas une var non vide, une clé de `secrets.required` ou un binding du niveau local, ou n'a pas de `name`. Avertissement pour une clé vide en local (slot optionnel) qui n'est ni une var, ni un secret requis, ni dans `optionalSecrets`, pour ce qu'un déploiement déclare sans le local, et pour un fichier sans bloc `env`. `--strict` transforme les ids factices des déploiements en erreurs. Un binding listé dans `apps.<app>.localOnlyBindings` de `rc.config.json` n'est pas exigé dans les déploiements, et un déploiement qui le déclare est une erreur.

```bash
rc check:deploy-config --strict
```

### `rc check:commit-message <fichier>`

Pour le hook `commit-msg` (`.vite-hooks/commit-msg` : `rc check:commit-message "$1"`). Contrôle l'en-tête seul, au format Conventional Commits : `type(scope): sujet`, type en minuscules parmi `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`, sujet non vide, ni start-case, ni PascalCase, ni majuscules (les segments entre guillemets ou accents graves sont ignorés), pas de point final, 200 caractères au plus. Les commentaires git et tout ce qui suit la ligne de ciseaux sont ignorés ; les messages que git génère (merge, `Revert "…"`, `fixup!`, `squash!`) passent. Ne lit pas `rc.config.json`.

### `rc check:worker-bundle --directory <sortie>`

À lancer après `wrangler deploy --dry-run --outdir dist` : lit les modules `.js`, `.mjs` et `.cjs` du dossier et échoue sur toute référence à `React` que rien ne lie (JSX classique : `React.createElement` sans import), qui lèverait « React is not defined » à la première requête. La détection s'appuie sur le transpileur de Bun : une chaîne, un commentaire, une propriété ou un nom lié ne comptent pas. Ne lit pas `rc.config.json`.

```jsonc
"build:cloudflare": "rm -rf dist && wrangler deploy --dry-run --outdir dist --define __RC_BUILD_SHA__:$(rc build:sha) && rc check:worker-bundle --directory dist && rc sentry:sourcemaps --app jobs --directory dist"
```

### `rc check:artifacts [--directory <sortie>]…`

À la fin de `build:cloudflare`, depuis le dossier de l'app. Scanne `.output` et `dist` (ou chaque `--directory`) et échoue quand :

- un artefact contient la valeur d'un secret : variables d'environnement et fichiers `.env*` dont la clé évoque `SECRET`, `TOKEN`, `PASSWORD`, `PRIVATE_KEY`, `DATABASE_URL`… (hors `VITE_` et `PUBLIC_`, valeurs de 8 caractères au moins) ;
- un Worker envoie plus de 48 MiB non compressé (Cloudflare refuse 64 MiB, et seulement au moment de l'envoi) ou son entrée dépasse 2 MiB (elle est analysée dans la limite de démarrage de 1 s) ;
- `client/` publie des source maps ;
- un module Worker référence React sans le lier (même contrôle que `rc check:worker-bundle`).

Ne lit pas `rc.config.json`.

### `rc build:prune-assets [--keep-env <VARIABLE>]`

Après `vp build`, depuis le dossier de l'app. Supprime `dist/server/.dev.vars`, que `@cloudflare/vite-plugin` écrit à chaque build avec les secrets de `secrets.required` en clair, et les `.woff2` de `dist/server/assets` qui existent déjà dans `dist/client/assets`. `RC_KEEP_DEV_VARS=1` (ou `<VARIABLE>=1` avec `--keep-env`) garde le `.dev.vars` quand `vite preview` doit démarrer avec ces secrets. Ne lit pas `rc.config.json`.

### `rc check:prisma-client [--write]`

Quand le client Prisma est commité (Workers Builds en a besoin avant la fin de l'installation), refuse un client qui ne correspond plus à son schéma : le schéma embarqué dans chaque client de `prisma.clients` (comparé sans les espaces, que Prisma réindente) doit être celui de `prisma.schema`, et la version qui l'a généré celle de `@prisma/client` installé. Avec `prisma.stamp`, un sceau (empreinte du schéma normalisé et des versions déclarées de `prisma` et `@prisma/client`) attrape aussi un client jamais commité, ce que la CI voit puisqu'elle régénère le client avant de lancer le lint. `--write` écrit le sceau après `prisma generate`. La commande ne régénère jamais rien : réécrire l'arbre au milieu d'un lint serait une surprise.

```bash
bun run db:generate && rc check:prisma-client --write
```

### `rc check:prisma-patch`

Vérifie que le patch du runtime edge de `@prisma/client` (décodage paresseux du graphe de paramètres, `Buffer` natif) s'applique encore après une montée de version : le runtime résolu depuis `prisma.dir` doit contenir chaque `prisma.runtimePatch.markers`. Sans le patch, chaque isolate paie environ 80 ms de CPU.

### `rc i18n:merge [--check] [--force]`

Fusionne les catalogues de messages. Chaque langue de `i18n.messages` est un dossier dont les sous-dossiers sont des espaces de noms (`<locale>/<espace>/index.json`, imbriquables), auquel s'ajoutent les catalogues des kits (`i18n.extraSources`). Chaque entrée de `i18n.outputs` reçoit un fichier `messages-<locale>.json`, avec les espaces de noms de `include` (dans cet ordre) ou sans ceux de `exclude`. Ne réécrit une langue que si une source est plus récente qu'une de ses sorties ; `--force` ou `CI=true` réécrit tout. `--check` n'écrit rien et sort en 1 en listant les sorties qui diffèrent des sources.

```jsonc
"scripts": {
  "build": "rc i18n:merge",
  "lint": "rc i18n:merge --check"
}
```

### `rc audit [--format md|text] [--output <fichier>]`

Rapport de conformité aux règles du kit, groupé par thème, avec un correctif précis par point en échec : `rc.config.json` présent et valide, `infisical.projectId` renseigné, plus d'ancienne dépendance `@rc/kit`, `@react-consulting/rc-kit` installé depuis npm (pas de lien local) à une version qui satisfait la clé `kit`, import des règles dans `CLAUDE.md` (ou `AGENTS.md`), plus de clone du kit (script d'amorçage, hooks d'installation, checkout en CI), pas de Biome / Ultracite, Vite+ avec le preset, pas de Drizzle, Prisma dans `packages/db`, `@base-ui/react` et registre `@rc` dans les workspaces qui ont `src/components/ui`, pas de Radix / Floating UI, pas de script local qui doublonne `rc`, puis les résultats de `check:naming` et `check:deploy-config`, et les scripts Workers Builds de chaque app (`build:cloudflare`, `deploy:cloudflare`, `upload:cloudflare`). Les scripts locaux remplacés par le kit (`on-workers-ci.ts`, `upload-sourcemaps.ts`, `build-commit-sha.ts`, `deployed-public-env.ts`, `deploy*.ts`, `check-commit-message.ts`, `assert-worker-bundle-react.ts`, `assert-worker-artifacts.ts`, `check-prisma-runtime-patch.ts`, `check-prisma-client-freshness.ts`, `prune-worker-server-assets.ts`…) sont signalés avec la commande qui les remplace. Code de sortie 1 si un point échoue (les avertissements ne comptent pas).

```bash
rc audit
rc audit --format text
rc audit --output docs/conformity/audit.md
```

### `rc doctor`

Vérifie le poste, à lancer après avoir cloné un projet sur une nouvelle machine : Bun 1.4.4 ou plus, pas d'ancienne dépendance `@rc/kit`, `@react-consulting/rc-kit` déclaré à une version publiée et installé dans `node_modules` (avertit quand il est lié à un clone par `bun link`), `rc.config.json` valide et clé `kit` satisfaite, import des règles présent, `.gitattributes` en LF, CLI `infisical` installée et session ouverte, `neonctl` connecté quand `database.provider` vaut `neon`. Sort en 1 si un point bloque ; les avertissements (`!`) ne bloquent pas.

```bash
bunx rc doctor
```

### `rc registry [--port <port>]`

Sert le registre `@rc` du paquet installé (`registry/public/r`) sur `http://127.0.0.1:4873/r/{name}.json`, l'URL que déclarent les `components.json`. À laisser tourner dans un terminal pendant `bunx shadcn@latest add @rc/<nom>`. Avec un clone lié par `bun link`, un composant modifié puis reconstruit (`bun --cwd=registry run build`) se voit tout de suite.

### `rc kit:migrate [--dry-run]`

Fait passer un projet de l'ancien clone voisin (`"@rc/kit": "link:../_rc-kit"`) au paquet npm :

- `@rc/kit` devient `@react-consulting/rc-kit@^<version du kit>` dans chaque `package.json` (catalog compris), et les apps dont les scripts lancent `rc` le déclarent aussi ;
- imports `@rc/kit/*` → `@react-consulting/rc-kit/*` (le registre de composants `@rc/<nom>` ne change pas), import des règles de `CLAUDE.md` / `AGENTS.md`, `$schema` et clé `kit` de `rc.config.json` (commentaires gardés) ;
- `scripts/ensure-rc-kit.ts` et les hooks `preinstall` / `postinstall` qui le lancent sont retirés ;
- `bun ../../scripts/on-workers-ci.ts` → `rc ci:only`, `bun ../../scripts/upload-sourcemaps.ts` → `rc sentry:sourcemaps`, imports de `scripts/build-commit-sha` et `scripts/deployed-public-env` → `@react-consulting/rc-kit/build`, `rc op:sync` → `rc secrets:pull` (le script `op:sync` devient `secrets:pull`, y compris quand un script TypeScript le lance) ; chaque ancien script est supprimé quand plus rien ne s'en sert, sinon signalé ;
- `--project <projet Sentry>` passe à `--app <app>` (l'app de `rc.config.json` dont `path` est le dossier du workspace) ; si `rc.config.json` n'a pas de clé `sentry`, elle est créée avec ces projets et l'organisation lue dans l'ancien `upload-sourcemaps.ts`.

Les dossiers cachés (`.worktrees`…) et les dépôts git imbriqués ne sont pas parcourus. Les workflows et actions GitHub (`.github/**/*.yml`) qui clonent encore le kit, la documentation et les fichiers `*.example` qui décrivent encore l'ancien montage et les réglages Workers Builds sont signalés, pas modifiés. `--dry-run` liste les changements sans écrire. Relancer la commande ne change plus rien.

### `rc new <dossier> --name <slug> --prefix <pfx> --account <entité> --account-id <id> [--sentry-org <org>] [--no-install]`

Crée un projet depuis le modèle `template/` du paquet installé :

```bash
bunx rc new contoso-mode --name contoso-mode --prefix gfa --title "Contoso Mode" --account contoso --account-id 0123456789abcdef0123456789abcdef --sentry-org contoso
```

Copie le modèle sans `node_modules`, `.turbo`, `.wrangler`, `dist`, `.output`, `.tanstack`, `bun.lock` ni secrets locaux (`.dev.vars`, `.env*` hors `.example`), puis remplace les jetons : préfixe `tpl-` des ressources, scope `@tpl/`, slug `rc-template`, titre `RC Template`, `account_id` par `--account-id` (ou `CLOUDFLARE_ACCOUNT_ID`). `@react-consulting/rc-kit` est déclaré en `^<version du kit qui lance rc new>` (ou `--kit-spec <spec>`, ou `--kit-path <clone>` pour tester un kit non publié), `rc.config.json` reçoit le `$schema` du paquet, `account`, `"kit": ">=<version>"` et `sentry.org`. Le `gitignore` du modèle devient `.gitignore` (npm retire les `.gitignore` des paquets publiés). Refuse une entité ou un `account_id` mal formés et un dossier non vide. Lance enfin `bun install` puis `bun run format` dans le nouveau dossier ; `--no-install` saute ces deux étapes et affiche les commandes à lancer. L'unicité du préfixe se vérifie à la main avant.

### `rc dev [service|préréglage ...] [--no-db] [--no-bootstrap]`

Démarre les services de développement déclarés dans `dev.targets` (voir [`docs/rc-config.md`](../docs/rc-config.md)). Sans argument, dans un terminal, un menu propose les services : `↑↓` pour naviguer, `espace` pour cocher, `a` pour tout cocher, `1`-`9` pour un préréglage, `entrée` pour lancer, `q` pour quitter. Le dernier choix est présélectionné (`.turbo/dev-selection.json`). Les services lancés avec un autre (`companions`) démarrent avec lui. Le menu affiche l'`url` de chaque service pour ouvrir l'ensemble d'un coup ; `${VAR}` et `${VAR:-défaut}` y lisent l'environnement, par exemple `"${PUPITRE_ROUTE_APP_URL:-http://app.projet.localhost:3001}"`. Avec des arguments, ou hors terminal, pas de menu : les noms sont des services ou des préréglages, hors terminal c'est `defaultPreset` (sinon tous les services).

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
- `--production` : terminal interactif obligatoire, nom du projet de production à taper, chaîne directe de la branche `main` de `database.neon.production.projectId` lue par `neonctl` et comparée à `endpointId`. Avec D1 : `wrangler d1 migrations apply --remote --env production`, avec le jeton Cloudflare partagé (voir « Jetons de `rc` »).

```bash
rc db:migrate
rc db:migrate --production
rc db:seed --production
```

### `rc db:guard`

Refuse (code 1) un fichier env local qui viserait la production : `APP_ENV` différent de `local`, `DATABASE_URL` absente, `NEON_BRANCH=main`, projet ou compute de production. À placer devant les commandes destructives du projet (`rc db:guard && prisma migrate dev`).

### `rc db:branch --delete [branche-git]`

Supprime la branche `feature/*` de la branche git (la courante par défaut). Refuse `development` et `main`.

### Passerelle de dev (`@react-consulting/rc-kit/dev-gateway`)

`createDevGateway({ upstreamPorts, resolve })` transmet les requêtes HTTP et les WebSockets vers le service que `resolve(request)` désigne, avec le chemin à lui donner (`{ upstream, path }`). Le projet garde ses règles de routage ; le kit fournit le transport, les en-têtes `x-forwarded-*` et la page 502 quand le service ne répond pas. `listenDevGateway({ gateway, port, name })` écoute sur `127.0.0.1` et `::1` et sort en 1 avec un message clair si le port est pris.

### Ports de dev (`@react-consulting/rc-kit/dev-ports`)

Une seule règle pour choisir les ports des serveurs de dev, importable depuis un `vite.config.ts`, un `astro.config.ts`, un script Bun et le code d'un Worker (JavaScript sans dépendance) :

```ts
import { devPortsOf, processDevEnv } from "@react-consulting/rc-kit/dev-ports"

const DEV_PORTS = devPortsOf(
  {
    servers: ["site", "appGateway", "app", "api", "realtime"],
    routes: { site: "site", appGateway: "app" },
    defaults: 3000,
  },
  processDevEnv()
)
```

- Sur un serveur Pupitre (`PUPITRE_PORT`, ou `PUPITRE_PORT_RANGE` seule) : un serveur qui a une route publiée prend son port (`PUPITRE_ROUTE_<LABEL>_PORT`), le premier serveur le port principal, les autres les ports libres de la plage, dans l'ordre. Une plage trop courte lève une erreur qui dit combien de ports demander dans l'app Pupitre.
- Ailleurs : `defaults`, un port de départ (ports consécutifs) ou un port par serveur (`{ web: 4321, admin: 3000 }`).
- `{ label: "app", whenMissing: "main" }` : sans cette route, le serveur partage le port principal (une passerelle qui sert deux hôtes).

Aides : `pupitreEnvOf(process.env)` pour un `define` vers un bundle sans `process.env` (relu par `processDevEnv(injecté)`), `pupitrePublicHosts(env)` pour `server.allowedHosts`, `pupitreRoutePort` et `pupitreRouteOrigin` pour une route, `portOf` et `originOf` pour valider une valeur.

## Preset Vite+

`@react-consulting/rc-kit/vite-plus` fournit la configuration Oxfmt / Oxlint commune (pas de point-virgule, guillemets doubles, `trailingComma: "es5"`, 80 colonnes, ignore des sorties de build, des fichiers générés et des migrations).

```ts
// vite.config.ts à la racine du projet
import { defineConfig } from "vite-plus"
import { rcFmt, rcLint, staged } from "@react-consulting/rc-kit/vite-plus"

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

## Développement du kit

```bash
bun install
bun run lint
bun run check:types
bun run test
bun devkit/cli.ts --help
```

La CI (`.github/workflows/ci.yml`) rejoue lint, types et tests sur Ubuntu, macOS et Windows, puis génère un projet avec `rc new` et le vérifie (lint, types, tests, build, avec le kit lié par `--kit-path`) sur les trois systèmes. Code portable : règle « Portable sur macOS, Linux et Windows » de `rules/code.md`.
