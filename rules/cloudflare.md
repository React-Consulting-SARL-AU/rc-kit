## Cloudflare

### Entités et comptes

Deux entités distinctes, à ne jamais confondre :

| Entité | Nature | Compte Cloudflare (`account`) | Organisation GitHub | Projets |
|---|---|---|---|---|
| React Consulting SARL AU | Société personnelle du fondateur | `react-consulting`, `0123456789abcdef0123456789abcdef` | `React-Consulting-SARL-AU` | `adv`, `gio`, `rac`, `rco`, `ppt`, `gfa`, `gbo`, `vtb` |
| Paperlessia SARL | Groupe fondé avec un associé pour le développement de logiciels au Maroc | `paperlessia`, `fedcba9876543210fedcba9876543210` | `paperlessia-sarl` | `rbx`, `rhs` |

Règles :
- Un projet suit son entité : compte Cloudflare, organisation GitHub et `account` de `rc.config.json` vont ensemble. Ne jamais créer ni déployer un Worker d'une entité sur le compte de l'autre.
- Nouveau projet : demander l'entité avant de réserver le préfixe, puis choisir le compte correspondant.
- Il n'existe qu'une entité du groupe : Paperlessia SARL. Aucun texte ne doit citer une autre dénomination ; la clé `paperlessia` désigne cette entité dans le code (`devkit/lib/naming.ts`, `schema/rc.config.schema.json`, CLI `rc new`).

Chaque `wrangler.jsonc` déclare son `account_id` explicitement.

### Préfixes de projet

Trois caractères, minuscules, uniques sur tous les comptes. Un nouveau projet ou un nouveau client d'un produit mono-tenant réserve le sien ici avant de créer la moindre ressource.

| Préfixe | Projet |
|---|---|
| `adv` | Fabrikam Motors |
| `gio` | Contoso Immo |
| `gfa` | Contoso Mode |
| `rbx` | React Box |
| `rhs` | Rihla Stay |
| `rac` | React Accounting |
| `rco` | site React Consulting |
| `ppt` | Pupitre |
| `gbo` | Wingtip |
| `vtb` | Tailspin |

### Nommage des ressources

Forme : `<pfx>-<rôle>[-<usage>]-<env>`, tout en minuscules, `usage` en kebab-case.

| Ressource | Forme | Exemples |
|---|---|---|
| Worker | `<pfx>-<rôle>-<env>`, rôle ∈ `web`, `admin`, `app`, `api`, `site`, `jobs`, `mail`, `realtime`, `studio` | `gio-web-prod`, `rbx-api-prod` |
| D1 | `<pfx>-d1[-<usage>]-<env>` | `adv-d1-prod`, `gio-d1-local` |
| KV | `<pfx>-kv[-<usage>]-<env>` | `adv-kv-prod`, `rbx-kv-auth-prod` |
| R2 | `<pfx>-<usage>-<env>`, jamais de `r2` dans le nom | `gio-media-prod`, `adv-files-local` |
| Queue | `<pfx>-queue-<usage>-<env>` | `rac-queue-storage-optimization-prod` |
| Workflow | `<pfx>-wf-<usage>-<env>` | `rbx-wf-purchase-ocr-prod` |
| Hyperdrive | `<pfx>-hyperdrive[-<usage>]-<env>` | `rbx-hyperdrive-prod` |
| Vectorize | `<pfx>-vec-<usage>-<env>` | `rbx-vec-docs-prod` |
| AI Gateway | `<pfx>-ai-gateway-<env>` | `gio-ai-gateway-prod` |
| Turnstile (ressource de compte) | `<pfx>-turnstile` | `adv-turnstile` |
| Projet Neon, bases externes | `<projet>-<env>` | `react-box-dev` |

Environnements :
- `local` : ressources miniflare sous `.wrangler/state` (niveau haut de `wrangler.jsonc`). Les noms et `id` locaux suivent quand même la convention.
- `dev` : vraies ressources distantes réservées au développement (jamais de donnée de production).
- `staging` : préproduction, si le projet en a une.
- `prod` : production.

Un client supplémentaire d'un produit mono-tenant reçoit son propre préfixe ; sa clé d'environnement Wrangler est son slug, ses ressources `<pfxClient>-<rôle>-prod`.

Bindings : `UPPER_SNAKE_CASE`, nommés par usage (`DB`, `MEDIA`, `FILES`, `KV`, `AUTH_KV`, `AI`, `EMAIL`, `API`), limiteurs de débit suffixés `_RATE_LIMITER` (`AUTH_RATE_LIMITER`), Workflows suffixés `_WORKFLOW`, queues `_QUEUE`, Durable Objects en classe PascalCase.

Un nom existant hors convention ne se renomme que si c'est sans risque (ressource locale, Worker sans état) ; sinon il est déclaré dans `naming.legacy` de `rc.config.json` et `rc check:naming` le tolère. Toute nouvelle ressource suit la convention, `rc check:naming` le vérifie (lancé par `bun run lint`). Procédure : skill `cloudflare-naming`.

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
| Commande de build | `bun scripts/ensure-rc-kit.ts && bun install --frozen-lockfile --filter <paquet> && bun --cwd=<dossier> run build:cloudflare` |
| Commande de déploiement | `bun --cwd=<dossier> run deploy:cloudflare` |
| Commande de version (branches hors production) | `bun --cwd=<dossier> run upload:cloudflare` |
| Chemins surveillés | `<dossier>/*`, `packages/*`, `package.json`, `bun.lock`, `turbo.json`, `tsconfig*.json` (projet à un seul paquet : `*`) |
| Variables de build | `SKIP_DEPENDENCY_INSTALL=1`, `RC_KIT_TOKEN` (secret), `CLOUDFLARE_ENV=<env>` pour un build Vite qui cible un environnement Wrangler, plus les `PUBLIC_*` lues au build |
| Jeton | le jeton « Workers Builds » du compte, avec le droit D1 : Edit en plus des droits par défaut |

`<dossier>` contient le `wrangler.jsonc` du Worker (`apps/<app>`, ou `.` pour un projet à un seul paquet) ; `<paquet>` est le `name` de son `package.json`. Un projet à un seul paquet installe **sans** `--filter` (`bun install --frozen-lockfile`) : sur une racine sans workspaces, Bun peut répondre « No workspace packages matched » et ne rien installer. Tout ce qui est propre à une app vit dans ses scripts, jamais dans les réglages Cloudflare :

- `build:cloudflare` génère ce que le build attend (client Prisma) puis construit ; `CLOUDFLARE_ENV=<env> bun run build:cloudflare` à la racine (tâche Turbo `build:cloudflare`, sans cache) rejoue les builds de toutes les apps en local. `deploy:cloudflare` lance `wrangler deploy` et `upload:cloudflare` lance `wrangler versions upload`, avec leurs options (`--config`, `--keep-vars`) et sans `cd`. Pas de `BUN_VERSION` : la version vient de `packageManager`.
- `scripts/ensure-rc-kit.ts` et `scripts/on-workers-ci.ts` sont copiés tels quels de `template/scripts/`. Le premier clone `../_rc-kit` avec `RC_KIT_TOKEN` quand le projet dépend du kit (sans effet sinon) : c'est ce qui rend l'installation possible pour un projet à un seul paquet. Le second lance un script du `package.json` seulement dans Workers Builds (`WORKERS_CI=1`).
- `SKIP_DEPENDENCY_INSTALL` et `--filter` : l'installation filtrée n'installe que l'app et ses paquets internes. Tout workspace que le build d'une app importe, même par un chemin de fichier, est donc déclaré dans ses dépendances (`workspace:*`), sinon ses propres dépendances manquent sur la machine de build.
- Migrations D1 : **uniquement par le build de l'app qui porte la base**, par son script `migrate:cloudflare`, que `build:cloudflare` appelle en premier avec `bun ../../scripts/on-workers-ci.ts migrate:cloudflare` : un build local ne migre jamais. Le seed rejoué ensuite n'écrit que sur une base vide. Une migration reste compatible avec la version précédente du Worker (ajouter, puis retirer dans une migration suivante) ; en cas de dégât, `wrangler d1 time-travel restore`. Aucun autre Worker ne migre.
- La CI GitHub ne build ni ne déploie : Workers Builds construit et déploie chaque Worker à chaque push (voir `git.md`).
