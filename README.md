# rc-kit

Kit commun de projets Cloudflare Workers en Bun : une seule base pour les règles, les composants, l'outillage et le démarrage de projet. Publié sur npm sous `@react-consulting/rc-kit`.

| Dossier | Contenu | Doc |
|---|---|---|
| `rules/` | règles communes (stack, architecture, code, interface, site public et SEO, Cloudflare, secrets, runtime, erreurs, Git) importées par chaque CLAUDE.md | `rules/index.md` |
| `registry/` | registre shadcn `@rc` : 81 éléments Base UI en tokens sémantiques, thème, barre de dev et module `/api/dev/*` | `registry/README.md`, `registry/CATALOG.md` |
| `devkit/` | CLI `rc` : `secrets:pull`, `secrets:push`, `secrets:check` (et, depuis un script, `projectSecret` de `@react-consulting/rc-kit/secrets`), `db:*`, `deploy`, `ci:only`, `sentry:sourcemaps`, `check:naming`, `check:deploy-config`, `audit`, `doctor`, `registry`, `kit:migrate`, `new`, `dev` | `devkit/README.md` |
| `presets/` | preset Vite+ `@react-consulting/rc-kit/vite-plus` (`rcFmt`, `rcLint`, `staged`) et aides de build `@react-consulting/rc-kit/build` (commit du build, `vars` publiques de l'environnement construit) | `devkit/README.md` |
| `runtime/` | code d'exécution des Workers : `@react-consulting/rc-kit/ai` (modèles Workers AI communs, appel par le binding `AI` et l'AI Gateway), `@react-consulting/rc-kit/observability/*` (erreurs vers Sentry, anonymisées, tunnel) | `rules/runtime.md`, `rules/observability.md` |
| `template/` | modèle de départ : Astro + TanStack Start + Elysia + Better Auth + Prisma sur D1 + Base UI + Vite+ | `template/README.md` |
| `claude/` | plugin Claude Code `rc` (skills `cloudflare-naming`, `components`, `new-project`, `audit`, `worker-performance`, `orchestrate` ; agents `scout`, `implementer`, `git-shipper`) | `claude/README.md` |
| `docs/` | contrat `rc.config.json` | `docs/` |

## Installer le kit

rc-kit est un paquet npm : chaque projet le déclare comme dépendance et `bun install` le place dans `node_modules`. Il n'a pas besoin de vivre à côté des projets, ni de clone dans un dossier voisin.

```bash
bun add -d @react-consulting/rc-kit
```

```bash
bun install
```

Le binaire `rc` est ensuite disponible dans les scripts du projet et par `bunx rc`. Les règles s'importent depuis `node_modules`, et le schéma de `rc.config.json` aussi.

## Modifier le kit

Cloner rc-kit n'importe où sur le poste, puis lier le paquet :

```bash
git clone <url du dépôt rc-kit>
```

```bash
cd rc-kit && bun link
```

Dans le projet qui doit voir les modifications :

```bash
bun link @react-consulting/rc-kit
```

Quand une modification doit atteindre les autres projets, publier : voir « Publication npm ». Un projet dépend alors d'une version précise, et la clé `kit` de son `rc.config.json` la fixe.

## Brancher un projet

Un projet encore relié à l'ancien clone voisin (`"@rc/kit": "link:../_rc-kit"`) : `bunx @react-consulting/rc-kit kit:migrate`, puis `bun install`.

Sinon :

1. `"@react-consulting/rc-kit": "^<version>"` en devDependency racine, `packageManager` en `bun@1.4.4` au moins, puis `bun install`.
2. `rc.config.json` à la racine (`docs/rc-config.md`), avec `"$schema": "./node_modules/@react-consulting/rc-kit/schema/rc.config.schema.json"`, `"kit": ">=<version>"` et `"infisical": { "projectId": "<uuid>" }` (projet Infisical du projet).
3. Première ligne du CLAUDE.md et du AGENTS.md : `@node_modules/@react-consulting/rc-kit/rules/index.md`.
4. `.gitattributes` : `* text=auto eol=lf`.
5. `vite.config.ts` : `import { rcFmt, rcLint, staged } from "@react-consulting/rc-kit/vite-plus"`.
6. `bunx rc doctor`, puis `bunx rc audit` pour voir ce qui reste.

Plugin Claude Code, une fois par poste :

```bash
claude plugin marketplace add React-Consulting-SARL-AU/rc-kit
```

```bash
claude plugin install rc@rc-kit
```

## Nouveau projet

Dans un projet où le kit est installé :

```bash
bunx rc new <slug> --name <slug> --prefix <pfx> --title "<Titre>" --account <entité> --account-id <id> --sentry-org <org>
```

## Publication npm

Le paquet `@react-consulting/rc-kit` se publie depuis `main` par `.github/workflows/release.yml` (semantic-release) : chaque commit `feat` ou `fix` crée une version, un tag `v<version>`, une entrée de `CHANGELOG.md` et une release GitHub. Le workflow ne publie rien tant que la variable de dépôt `KIT_RELEASE_ENABLED` ne vaut pas `true`.

Mise en place, une fois :

1. Sur npmjs.com, paquet → Settings → Trusted publishing → GitHub Actions : ce dépôt, workflow `release.yml`. Le workflow publie par OIDC (`id-token: write`), sans jeton npm dans les secrets. npm n'accepte un trusted publisher que sur un paquet qui existe : un nouveau nom se publie une première fois à la main (`npm publish` avec un compte membre de l'organisation).
2. Repère de version : un tag `v<version>` existe sur le commit qui porte cette version, pour que semantic-release ne reparte pas de 1.0.0.
3. Variable de dépôt `KIT_RELEASE_ENABLED` = `true`.

## CI et déploiement

- rc-kit : `.github/workflows/ci.yml` vérifie le kit et un projet généré sur Ubuntu, macOS et Windows ; `.github/workflows/release.yml` publie le paquet npm.
- Projets : la CI fait un `bun install` normal, le kit vient du registre npm. Workers Builds installe en filtrant (`--filter`) selon `rules/cloudflare.md`.
