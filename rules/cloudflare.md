## Cloudflare

### Entités et comptes

Un projet appartient à une entité (la société qui le porte), désignée par la clé `account` de `rc.config.json` (minuscules et tirets). L'entité fixe ensemble le compte Cloudflare, l'organisation GitHub et l'organisation Sentry du projet.

- Ne jamais créer ni déployer un Worker d'une entité sur le compte d'une autre.
- Nouveau projet : demander l'entité avant de choisir le préfixe, puis le compte Cloudflare correspondant.

Chaque `wrangler.jsonc` déclare son `account_id` explicitement, le même pour tous les Workers du projet (`rc check:naming` le vérifie). Les identifiants de compte ne vivent pas dans le kit : on les lit dans l'URL du tableau de bord Cloudflare.

### Préfixes de projet

Trois lettres minuscules, uniques sur tous les comptes. Un nouveau projet ou un nouveau client d'un produit mono-tenant fait valider le sien par la personne qui tient la liste des préfixes, avant de créer la moindre ressource.

### Nommage des ressources

Forme : `<pfx>-<rôle>[-<usage>]-<env>`, tout en minuscules, `usage` en kebab-case.

| Ressource | Forme | Exemples |
|---|---|---|
| Worker | `<pfx>-<rôle>-<env>`, rôle ∈ `web`, `admin`, `app`, `api`, `site`, `jobs`, `mail`, `realtime`, `pos`, `studio` | `acm-web-prod`, `ctz-api-prod` |
| D1 | `<pfx>-d1[-<usage>]-<env>` | `fab-d1-prod`, `acm-d1-local` |
| KV | `<pfx>-kv[-<usage>]-<env>` | `fab-kv-prod`, `ctz-kv-auth-prod` |
| R2 | `<pfx>-<usage>-<env>`, jamais de `r2` dans le nom | `acm-media-prod`, `fab-files-local` |
| Queue | `<pfx>-queue-<usage>-<env>` | `nwd-queue-emails-prod` |
| Workflow | `<pfx>-wf-<usage>-<env>` | `ctz-wf-invoice-ocr-prod` |
| Hyperdrive | `<pfx>-hyperdrive[-<usage>]-<env>` | `ctz-hyperdrive-prod` |
| Vectorize | `<pfx>-vec-<usage>-<env>` | `ctz-vec-docs-prod` |
| AI Gateway | `<pfx>-ai-gateway-<env>` | `acm-ai-gateway-prod` |
| Turnstile (ressource de compte) | `<pfx>-turnstile` | `fab-turnstile` |
| Projet Neon, bases externes | `<projet>-<env>` | `contoso-dev` |

Environnements :
- `local` : ressources miniflare sous `.wrangler/state` (niveau haut de `wrangler.jsonc`). Les noms et `id` locaux suivent quand même la convention.
- `dev` : vraies ressources distantes réservées au développement (jamais de donnée de production).
- `staging` : préproduction, si le projet en a une.
- `prod` : production.

Un client supplémentaire d'un produit mono-tenant reçoit son propre préfixe ; sa clé d'environnement Wrangler est son slug, ses ressources `<pfxClient>-<rôle>-prod`.

Bindings : `UPPER_SNAKE_CASE`, nommés par usage (`DB`, `MEDIA`, `FILES`, `KV`, `AUTH_KV`, `AI`, `EMAIL`, `API`), limiteurs de débit suffixés `_RATE_LIMITER` (`AUTH_RATE_LIMITER`), Workflows suffixés `_WORKFLOW`, queues `_QUEUE`, Durable Objects en classe PascalCase.

Un nom existant hors convention ne se renomme que si c'est sans risque (ressource locale, Worker sans état) ; sinon il est déclaré dans `naming.legacy` de `rc.config.json` et `rc check:naming` le tolère. Toute nouvelle ressource suit la convention, `rc check:naming` le vérifie (lancé par `bun run lint`). Un binding de service vers le Worker d'un autre projet (un site client lié à l'admin d'un produit mono-tenant) déclare ce Worker dans `naming.externalWorkers`. Procédure : skill `cloudflare-naming`.

### Wrangler

- Deux niveaux par `wrangler.jsonc` : le niveau haut est le local, `env.production` (et éventuellement `env.staging`, `env.<client>`) les déploiements. **Un environnement n'hérite ni des bindings ni des `vars`** : tout ajout se fait à chaque niveau. `rc check:deploy-config` le vérifie.
- Une clé optionnelle en local se déclare vide dans les `vars` du niveau local, sinon Wrangler ne la lit pas dans `.dev.vars`.
- `secrets.required` liste les secrets attendus en production.
- Déploiement manuel (secours, client mono-tenant pas encore connecté) par `rc deploy <app> [env]` : build avec `CLOUDFLARE_ENV=<env>`, vérification du nom du Worker construit, puis `wrangler deploy`. Jamais `wrangler deploy` à la main sur un build dont on n'a pas vérifié la cible.

### Déploiement continu (Workers Builds)

Chaque Worker déployé est connecté à son dépôt GitHub par Workers Builds (*Worker → Settings → Builds*) et déploie la branche `main`. Réglages identiques partout :

| Réglage | Valeur |
|---|---|
| Dossier racine | `/` (racine du dépôt, jamais un sous-dossier : aucune commande ne fait `cd`) |
| Branche de production | `main` |
| Commande de build | `bun install --frozen-lockfile --filter <paquet> && bun --cwd=<dossier> run build:cloudflare` |
| Commande de déploiement | `bun --cwd=<dossier> run deploy:cloudflare` |
| Commande de version (branches hors production) | `bun --cwd=<dossier> run upload:cloudflare` |
| Chemins surveillés | `<dossier>/*`, `packages/*`, `scripts/*`, `package.json`, `bun.lock`, `turbo.json`, `tsconfig*.json` (projet à un seul paquet : `*`) |
| Variables de build | `SKIP_DEPENDENCY_INSTALL=1`, `CLOUDFLARE_ENV=<env>` pour un build Vite qui cible un environnement Wrangler, plus les `PUBLIC_*` lues au build ; déclarées dans `build` et `apps.<app>.build` de `rc.config.json` et écrites par `rc secrets:push <app\|all> production`, jamais posées à la main dans le tableau de bord |
| Jeton | le jeton « Workers Builds » du compte, avec le droit D1 : Edit en plus des droits par défaut |

`<dossier>` contient le `wrangler.jsonc` du Worker (`apps/<app>`, ou `.` pour un projet à un seul paquet) ; `<paquet>` est le `name` de son `package.json`. Un projet à un seul paquet installe **sans** `--filter` (`bun install --frozen-lockfile`) : sur une racine sans workspaces, Bun peut répondre « No workspace packages matched » et ne rien installer. Tout ce qui est propre à une app vit dans ses scripts, jamais dans les réglages Cloudflare :

- `build:cloudflare` génère ce que le build attend (client Prisma) puis construit ; `CLOUDFLARE_ENV=<env> bun run build:cloudflare` à la racine (tâche Turbo `build:cloudflare`, sans cache) rejoue les builds de toutes les apps en local. `deploy:cloudflare` lance `wrangler deploy` et `upload:cloudflare` lance `wrangler versions upload`, avec leurs options (`--config`, `--keep-vars`) et sans `cd`. Pas de `BUN_VERSION` : la version vient de `packageManager`.
- `rc ci:only <script>` lance un script du `package.json` seulement dans Workers Builds (`WORKERS_CI=1`). Une app dont les scripts appellent `rc` déclare `@react-consulting/rc-kit` dans ses `devDependencies` : l'installation filtrée ne lui donne pas le `rc` de la racine.
- `SKIP_DEPENDENCY_INSTALL` et `--filter` : l'installation filtrée n'installe que l'app et ses paquets internes. Tout workspace que le build d'une app importe, même par un chemin de fichier, est donc déclaré dans ses dépendances (`workspace:*`), sinon ses propres dépendances manquent sur la machine de build.
- Migrations D1 : **uniquement par le build de l'app qui porte la base**, par son script `migrate:cloudflare`, que `build:cloudflare` appelle en premier avec `rc ci:only migrate:cloudflare` : un build local ne migre jamais. Le seed rejoué ensuite n'écrit que sur une base vide. Une migration reste compatible avec la version précédente du Worker (ajouter, puis retirer dans une migration suivante) ; en cas de dégât, `wrangler d1 time-travel restore`. Aucun autre Worker ne migre.
- La CI GitHub ne build ni ne déploie : Workers Builds construit et déploie chaque Worker à chaque push (voir `git.md`).
