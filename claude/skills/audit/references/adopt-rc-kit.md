# Adopter le kit dans un projet existant

Premier chantier de toute mise en conformité : il ne change pas le comportement de l'application. Détail des commandes : `node_modules/@react-consulting/rc-kit/devkit/README.md`.

Un projet encore relié à l'ancien clone voisin (`"@rc/kit": "link:../_rc-kit"`, `scripts/ensure-rc-kit.ts`) commence par `bunx @react-consulting/rc-kit kit:migrate --dry-run`, puis `kit:migrate`, `bun install` et la liste « À faire ensuite » qu'elle affiche ; les étapes ci-dessous ne gardent alors que ce qu'elle n'a pas couvert.

## 1. Dépendance et configuration

1. `package.json` racine : `"packageManager": "bun@1.4.4"` au minimum, `"@react-consulting/rc-kit": "^<version>"` en devDependency, puis `bun install` ; puis `bunx rc doctor`, qui vérifie la version de Bun, les règles importées et `.gitattributes`.
2. CI : un `bun install` normal suffit, le kit vient du registre npm (aucun clone à ajouter). Déploiement : connecter chaque Worker à Workers Builds avec les réglages communs de `rules/cloudflare.md` (racine `/`, `SKIP_DEPENDENCY_INSTALL=1`, installation filtrée, script `build:cloudflare` dans chaque app). Chaque app dont les scripts appellent `rc` déclare aussi `@react-consulting/rc-kit` dans ses `devDependencies`.
3. Créer `rc.config.json` (`node_modules/@react-consulting/rc-kit/docs/rc-config.md`) : `$schema`, `project`, `kit` (`>=<version installée>`), `prefix`, `account`, `apps` (avec `dependsOn` pour le site qui dépend de l'admin), `infisical` (étape 5), `sentry`, `devEnvFiles` (fichiers écrits, filtre `PUBLIC_*`, clés générées comme `BETTER_AUTH_SECRET`), `optionalSecrets` pour les secrets facultatifs de production.
4. Ajouter un `.gitattributes` (`* text=auto eol=lf`, copié de `template/.gitattributes`).
5. Secrets : créer le projet Infisical du projet (environnements `dev` et `prod`), y reporter les clés de `.dev.vars.example` et `.env.example` avec leurs valeurs (à faire par l'utilisateur, jamais par l'agent), puis écrire son identifiant dans `infisical.projectId` de `rc.config.json`. Ajouter `.infisical-token` au `.gitignore` ; le développeur y dépose le jeton du projet (une ligne, transmis par un canal sûr, jamais dans le chat).

## 2. Scripts

1. Faire pointer les scripts du `package.json` vers `rc` : `dev` = `rc secrets:pull && turbo run dev`, `secrets:push` → `rc secrets:push`, `deploy*` → `rc deploy <app|all>`, ajouter `secrets:check` et `audit` (`rc audit`). `lint` commence par `rc check:naming && rc check:deploy-config`. Dans `build:cloudflare` : `rc ci:only migrate:cloudflare` pour les migrations, `rc sentry:sourcemaps --app <app> --directory <sortie>` pour les source maps.
2. Supprimer les scripts locaux devenus doublons (`rc audit` les liste : `deploy*.ts`, `check-deploy-config.ts`, `check-worker-secrets.ts`, `on-workers-ci.ts`, `upload-sourcemaps.ts`, `build-commit-sha.ts`, `deployed-public-env.ts`, `check-commit-message.ts` (hook `commit-msg` → `rc check:commit-message "$1"`), `assert-worker-bundle-react.ts`, `assert-worker-artifacts.ts`, `check-prisma-runtime-patch.ts`, `check-prisma-client-freshness.ts`, `prune-worker-server-assets.ts` (clés `prisma` et `i18n` de `rc.config.json` : `docs/rc-config.md`), et leurs `lib/` s'ils ne servent plus) ; garder les scripts propres au projet. Les configs Vite et Astro importent `resolveBuildCommitSha` et `readDeployedPublicEnv` de `@react-consulting/rc-kit/build`.
3. Vérifier en local : `bun run dev` (avec et sans session `infisical login`), `bunx rc secrets:push all --dry-run`, `bunx rc deploy all --dry-run`.

## 3. Règles et Claude

1. Première ligne du CLAUDE.md du projet : `@node_modules/@react-consulting/rc-kit/rules/index.md` (chemin relatif, jamais `~/…` : il doit marcher sur macOS, Linux et Windows quel que soit le dossier parent).
2. Retirer du CLAUDE.md ce que les règles communes couvrent déjà (Bun, catalogue, un composant par fichier, artefacts générés, secrets Infisical, nommage Cloudflare générique, Git, Elysia `aot: false`, environnements Wrangler non hérités) ; garder la structure, les commandes et les spécificités du projet.
3. `.claude/settings.json` : `"enabledPlugins": { "rc@rc-kit": true }`.
4. `bunx rc audit` : les points « Outillage » et « Règles » doivent passer.
