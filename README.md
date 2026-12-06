# rc-kit

Kit commun des projets React Consulting : une seule base pour les règles, les composants, l'outillage et le démarrage de projet.

| Dossier | Contenu | Doc |
|---|---|---|
| `rules/` | règles communes (stack, architecture, code, interface, Cloudflare, secrets, runtime, erreurs, Git) importées par chaque CLAUDE.md | `rules/index.md` |
| `registry/` | registre shadcn `@rc` : 81 éléments Base UI en tokens sémantiques, thème, barre de dev et module `/api/dev/*` | `registry/README.md`, `registry/CATALOG.md` |
| `devkit/` | CLI `rc` : `op:sync`, `secrets:push`, `secrets:check`, `db:*`, `deploy`, `check:naming`, `check:deploy-config`, `audit`, `new` | `devkit/README.md` |
| `presets/` | preset Vite+ `@rc/kit/vite-plus` (`rcFmt`, `rcLint`, `staged`) | `devkit/README.md` |
| `runtime/` | code d'exécution des Workers : `@rc/kit/ai` (modèles Workers AI communs, appel par le binding `AI` et l'AI Gateway), `@rc/kit/observability/*` (erreurs vers Sentry, anonymisées, tunnel) | `rules/runtime.md`, `rules/observability.md` |
| `template/` | modèle de départ : Astro + TanStack Start + Elysia + Better Auth + Prisma sur D1 + Base UI + Vite+ | `template/README.md` |
| `claude/` | plugin Claude Code `rc` (skills `cloudflare-naming`, `components`, `new-project`, `audit`) | `claude/README.md` |
| `docs/` | contrat `rc.config.json` | `docs/` |

## Où vit rc-kit

Une seule convention, identique sur macOS, Linux (VPS) et Windows : rc-kit est cloné sous le nom `_rc-kit` **dans le même dossier que les projets**, quel que soit ce dossier. Tout le reste s'en déduit par des chemins relatifs : `link:../_rc-kit` dans `package.json`, `@../_rc-kit/rules/index.md` dans CLAUDE.md, `bunx rc …` pour la CLI. Aucun chemin absolu ni `~/…`.

Nouvelle machine :

```bash
git clone git@github.com:React-Consulting-SARL-AU/rc-kit.git _rc-kit
```

```bash
git clone git@github.com:React-Consulting-SARL-AU/<projet>.git
```

```bash
cd <projet> && bun install && bunx rc doctor
```

Itérer sur rc-kit : modifier `_rc-kit`, le changement se voit tout de suite dans chaque projet (lien). Partager : pousser rc-kit, puis `git pull` dans `_rc-kit` sur les autres machines. Quand un projet dépend d'un changement, augmenter `version` dans `package.json` de rc-kit et la clé `kit` du `rc.config.json` du projet : `rc` refusera un clone en retard.

## Brancher un projet

1. `"@rc/kit": "link:../_rc-kit"` en devDependency racine, `packageManager` en `bun@1.4.4` au moins, puis `bun install`.
2. `rc.config.json` à la racine (`docs/rc-config.md`), avec `"kit": ">=<version>"` et `"infisical": { "projectId": "<uuid>" }` (projet Infisical du projet).
3. Première ligne du CLAUDE.md : `@../_rc-kit/rules/index.md`.
4. `.gitattributes` : `* text=auto eol=lf`.
5. `vite.config.ts` : `import { rcFmt, rcLint, staged } from "@rc/kit/vite-plus"`.
6. `bunx rc doctor`, puis `bunx rc audit` pour voir ce qui reste.

Plugin Claude Code, une fois par poste :

```bash
claude plugin marketplace add React-Consulting-SARL-AU/rc-kit
```

```bash
claude plugin install rc@rc-kit
```

## Nouveau projet

Depuis le dossier qui contient `_rc-kit` et les projets :

```bash
bun _rc-kit/devkit/cli.ts new <slug> --name <slug> --prefix <pfx> --title "<Titre>"
```

## Publication npm

Le paquet `@react-consulting/kit` se publie depuis `main` par `.github/workflows/release.yml` (semantic-release) : chaque commit `feat` ou `fix` crée une version, un tag `v<version>`, une entrée de `CHANGELOG.md` et une release GitHub. Le workflow ne publie rien tant que la variable de dépôt `KIT_RELEASE_ENABLED` ne vaut pas `true`.

Mise en place, une fois :

1. Organisation npm `react-consulting`, paquet `@react-consulting/kit` publié une première fois avec le secret `NPM_TOKEN` (jeton de publication, supprimé ensuite).
2. Sur npmjs.com, paquet → Settings → Trusted publishing : dépôt `React-Consulting-SARL-AU/rc-kit`, workflow `release.yml`. Une fois en place, retirer `NPM_TOKEN`.
3. Repère de version : tag `v0.11.0` sur le commit qui porte `version` 0.11.0, pour que la prochaine version parte de 0.11.0 et non de 1.0.0.
4. Variable de dépôt `KIT_RELEASE_ENABLED` = `true`.

Modifier le kit en local : `bun link` dans `_rc-kit`, puis dans chaque projet `bun link @react-consulting/kit`.

## CI et déploiement

- rc-kit : `.github/workflows/ci.yml` vérifie le kit et un projet généré sur Ubuntu, macOS et Windows ; `.github/workflows/release.yml` publie le paquet npm.
- Projets : la CI clone rc-kit (public) à côté du projet ; Workers Builds installe en filtrant (`--filter`), sans rc-kit (`rules/cloudflare.md`).
