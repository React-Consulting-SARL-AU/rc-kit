# rc-kit

La base commune des projets React Consulting : des applications web sur Cloudflare Workers, écrites en TypeScript et outillées avec Bun.

Le kit est un paquet npm, `@react-consulting/rc-kit`. Un projet l'installe comme n'importe quelle dépendance et y trouve :

- **les règles** que suivent humains et agents (stack, architecture, nommage Cloudflare, secrets, interface, site public et SEO, Git) ;
- **la CLI `rc`**, qui fait le travail répétitif : secrets, démarrage du dev, base de données, déploiement, contrôles ;
- **du code partagé** importable dans les apps : ports de dev, passerelle de dev, Workers AI, Sentry, presets de lint et de build ;
- **un registre de composants** `@rc` (Base UI + Tailwind), copiés dans le projet ;
- **un modèle** pour démarrer un nouveau projet ;
- **un plugin Claude Code** (skills et agents).

Tout ce qu'un projet ferait de la même façon qu'un autre vit ici, une seule fois. Un projet ne garde que ce qui lui est propre.

## Sommaire

- [Ce que contient le kit](#ce-que-contient-le-kit)
- [Démarrer](#démarrer)
- [Au quotidien](#au-quotidien)
- [Code importable](#code-importable)
- [Mettre le kit à jour dans un projet](#mettre-le-kit-à-jour-dans-un-projet)
- [Modifier le kit](#modifier-le-kit)
- [Publication et CI](#publication-et-ci)

## Ce que contient le kit

| Dossier | Contenu | Documentation |
|---|---|---|
| `rules/` | Règles communes, importées par le `CLAUDE.md` de chaque projet | [`rules/index.md`](rules/index.md) |
| `devkit/` | CLI `rc` et ses bibliothèques | [`devkit/README.md`](devkit/README.md) |
| `presets/` | Modules JavaScript chargeables par Node depuis une config Vite ou Astro : preset Vite+, aides de build, ports de dev | [`devkit/README.md`](devkit/README.md#ports-de-dev-react-consultingrc-kitdev-ports) |
| `runtime/` | Code exécuté dans les Workers : Workers AI, erreurs vers Sentry | [`rules/runtime.md`](rules/runtime.md), [`rules/observability.md`](rules/observability.md) |
| `registry/` | Registre shadcn `@rc` : composants Base UI en tokens sémantiques, thème, barre de dev | [`registry/README.md`](registry/README.md) |
| `template/` | Modèle de projet : Astro + TanStack Start + Elysia + Better Auth + Prisma sur D1 | [`template/README.md`](template/README.md) |
| `claude/` | Plugin Claude Code `rc` : skills et agents | [`claude/README.md`](claude/README.md) |
| `docs/` | Contrat de `rc.config.json`, le fichier de configuration d'un projet | [`docs/rc-config.md`](docs/rc-config.md) |
| `schema/` | Schéma JSON de `rc.config.json` | |

## Démarrer

### Créer un projet

Depuis n'importe quel projet où le kit est installé :

```bash
bunx rc new <dossier> --name <slug> --prefix <pfx> --title "<Titre>" --account <entité> --account-id <id> --sentry-org <org>
```

Le préfixe (trois lettres) doit être unique sur tous les comptes Cloudflare : le faire valider avant de créer quoi que ce soit (`rules/cloudflare.md`). Le détail est dans [`template/README.md`](template/README.md).

### Brancher un projet existant

1. Installer le kit :

   ```bash
   bun add -d @react-consulting/rc-kit
   ```

2. Créer `rc.config.json` à la racine ([`docs/rc-config.md`](docs/rc-config.md)) avec au moins :

   ```jsonc
   {
     "$schema": "./node_modules/@react-consulting/rc-kit/schema/rc.config.schema.json",
     "project": "<slug>",
     "kit": ">=<version installée>",
     "prefix": "<pfx>",
     "account": "<entité>",
     "infisical": { "projectId": "<uuid du projet Infisical>" },
   }
   ```

3. Mettre en première ligne du `CLAUDE.md` (et de l'`AGENTS.md`) :

   ```md
   @node_modules/@react-consulting/rc-kit/rules/index.md
   ```

4. Ajouter `.gitattributes` avec `* text=auto eol=lf`, et brancher le preset Vite+ dans `vite.config.ts` (`rcFmt`, `rcLint`, `staged`).

5. Vérifier le poste, puis lister ce qui reste à mettre en conformité :

   ```bash
   bunx rc doctor
   ```

   ```bash
   bunx rc audit
   ```

Un projet encore relié à l'ancien clone voisin (`"@rc/kit": "link:../_rc-kit"`) passe au paquet npm par `bunx @react-consulting/rc-kit kit:migrate`.

### Sur une nouvelle machine

Seul le projet est cloné, le kit arrive avec `bun install` :

```bash
git clone <url du projet> && cd <projet> && bun install && bunx rc doctor
```

Pour les secrets, `rc` utilise ce que la machine fournit : un fichier `.infisical-token` à la racine du projet, sinon l'identité machine Infisical du poste (cas d'un serveur de dev), sinon la session `infisical login`. Les jetons de `rc` (Cloudflare, Expo, npm) viennent du projet Infisical partagé « React Consulting - Shared » : le poste ou l'identité machine doit en être membre (Viewer), et `wrangler login` n'est plus nécessaire pour déployer. Détail : [`rules/secrets.md`](rules/secrets.md).

Plugin Claude Code, une fois par poste :

```bash
claude plugin marketplace add React-Consulting-SARL-AU/rc-kit && claude plugin install rc@rc-kit
```

## Au quotidien

| Besoin | Commande |
|---|---|
| Démarrer le dev : secrets, base, puis les services choisis | `bun run dev` (`rc dev`) |
| Rafraîchir les secrets locaux depuis Infisical | `rc secrets:pull` |
| Vérifier nommage Cloudflare et configs Wrangler | `rc check:naming`, `rc check:deploy-config` (lancés par `bun run lint`) |
| Contrôles de dépôt : message de commit, bundle et artefacts Worker, client Prisma et son patch, catalogues i18n | `rc check:commit-message`, `rc check:worker-bundle`, `rc check:artifacts`, `rc check:prisma-client`, `rc check:prisma-patch`, `rc i18n:merge --check`, `rc build:prune-assets` |
| Base de dev Neon : branche, migrations, seed | `rc db:env`, `rc db:migrate`, `rc db:seed` |
| Déployer à la main (secours) | `rc deploy <app> [env]` |
| Pousser les secrets et variables de build de production, ou vérifier les secrets | `rc secrets:push <app> production`, `rc secrets:check production` |
| Lancer une étape seulement dans Workers Builds | `rc ci:only <script>` |
| Diagnostiquer le poste, auditer le projet | `rc doctor`, `rc audit` |

Chaque commande a son aide (`rc <commande> --help`) et sa section dans [`devkit/README.md`](devkit/README.md). Le déploiement normal ne passe pas par `rc deploy` : Workers Builds construit et déploie chaque Worker à chaque push sur `main` ([`rules/cloudflare.md`](rules/cloudflare.md)).

## Code importable

| Import | Sert à | Chargé par |
|---|---|---|
| `@react-consulting/rc-kit/vite-plus` | Preset Oxfmt et Oxlint commun (`rcFmt`, `rcLint`, `staged`) | `vite.config.ts` racine |
| `@react-consulting/rc-kit/build` | Commit du build, `vars` publiques de l'environnement construit | configs Vite et Astro |
| `@react-consulting/rc-kit/dev-ports` | Ports de dev : routes et plage Pupitre d'abord, ports du projet sinon | configs, scripts, Workers |
| `@react-consulting/rc-kit/dev-gateway` | Passerelle de dev : transport HTTP et WebSocket, page 502 | script de passerelle |
| `@react-consulting/rc-kit/secrets` | Lire un secret Infisical depuis un script (`projectSecret`), ou un jeton de `rc` (`cliSecret`) | scripts Bun |
| `@react-consulting/rc-kit/ai` | Workers AI par le binding `AI` et l'AI Gateway, modèles communs | Workers |
| `@react-consulting/rc-kit/observability/*` | Erreurs vers Sentry, anonymisées, tunnel navigateur | Workers et navigateur |
| `@react-consulting/rc-kit/naming` | Règles de nommage Cloudflare | outillage |

Un module importé par une config Vite ou Astro est écrit en JavaScript avec ses types à côté (`presets/*.js` et `*.d.ts`), parce que Node refuse le TypeScript venu de `node_modules`. Les autres sont des sources TypeScript, compatibles `erasableSyntaxOnly`.

## Mettre le kit à jour dans un projet

1. Changer la version dans **tous** les `package.json` du projet qui déclarent le kit, pas seulement la racine. En `0.x`, `^0.16.0` n'accepte pas `0.17.0` : un workspace oublié garde l'ancienne version.

   ```bash
   grep -rl --include=package.json --exclude-dir=node_modules '"@react-consulting/rc-kit"' .
   ```

2. Relever la clé `kit` de `rc.config.json` (`">=0.17.0"`) : `rc` refuse alors de tourner avec un kit plus ancien.

3. Installer et vérifier :

   ```bash
   bun install && bun run lint && bun run check:types && bun run test
   ```

Les nouveautés et ce qu'elles demandent aux projets sont dans [`CHANGELOG.md`](CHANGELOG.md).

## Modifier le kit

Le kit se modifie dans son propre dépôt, jamais dans le `node_modules` d'un projet.

```bash
git clone git@github.com:React-Consulting-SARL-AU/rc-kit.git && cd rc-kit && bun install
```

Pour essayer une modification dans un projet avant de la publier :

```bash
bun link
```

```bash
cd <projet> && bun link @react-consulting/rc-kit
```

Avant de pousser :

```bash
bun run lint && bun run check:types && bun run test
```

Quelques principes :

- Une amélioration utile à plusieurs projets remonte dans le kit, et chaque projet supprime sa copie locale. Un comportement propre à un projet se règle par `rc.config.json` ou par une option, jamais par une branche au nom du projet.
- Le code tourne sur macOS, Linux et Windows ([`rules/code.md`](rules/code.md)) ; la CI le vérifie sur les trois.
- Les messages de commit suivent Conventional Commits : `feat` publie une version mineure, `fix` une version corrective, `docs` et `chore` rien.

## Publication et CI

Chaque push sur `main` passe par deux workflows :

- `.github/workflows/ci.yml` : lint, types et tests du kit, puis un projet généré par `rc new` et vérifié (lint, types, tests, build), sur Ubuntu, macOS et Windows ;
- `.github/workflows/release.yml` : semantic-release publie le paquet sur npm à chaque commit `feat` ou `fix`, avec un tag `v<version>`, une entrée de `CHANGELOG.md` et une release GitHub. La version arrive sur npm quelques minutes plus tard.

La publication passe par le trusted publishing npm (OIDC, sans jeton dans les secrets du dépôt). Elle n'est active que si la variable de dépôt `KIT_RELEASE_ENABLED` vaut `true`.

Un nouveau nom de paquet doit d'abord être publié une fois à la main (`npm publish`, compte membre de l'organisation), puis déclaré dans npmjs.com, Settings, Trusted publishing, avec ce dépôt et le workflow `release.yml`. semantic-release repart du dernier tag `v<version>` : il doit exister sur le commit qui porte cette version.
