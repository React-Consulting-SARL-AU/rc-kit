# Adopter rc-kit dans un projet existant

Premier chantier de toute mise en conformité : il ne change pas le comportement de l'application. Détail des commandes : `../_rc-kit/devkit/README.md`.

## 1. Dépendance et configuration

1. `package.json` racine : `"packageManager": "bun@1.4.4"` au minimum (Bun 1.4.2 lit `link:../_rc-kit` comme un lien global et pointe dans `~/.bun/install/global`), `"@rc/kit": "link:../_rc-kit"` en devDependency (jamais `file:`), copier `template/scripts/ensure-rc-kit.ts` et ses scripts `preinstall` / `postinstall` (clonage automatique de rc-kit), puis `bun install` ; puis `bunx rc doctor`, qui vérifie le lien, la version de Bun, les règles importées et `.gitattributes`.
2. CI : copier `template/.github/workflows/ci.yml` tel quel (il clone rc-kit à côté du projet avec le secret `RC_KIT_TOKEN`, jeton en lecture seule sur `React-Consulting-SARL-AU/rc-kit`, à ajouter au dépôt). Déploiement : connecter chaque Worker à Workers Builds avec les réglages communs de `rules/cloudflare.md` (racine `/`, `SKIP_DEPENDENCY_INSTALL=1`, installation filtrée, script `build:cloudflare` dans chaque app).
3. Créer `rc.config.json` (`../_rc-kit/docs/rc-config.md`) : `project`, `prefix`, `account`, `apps` (avec `dependsOn` pour le site qui dépend de l'admin), `infisical` (étape 5 ci-dessous), `devEnvFiles` repris du script `op-sync` local (fichiers écrits, filtre `PUBLIC_*`, clés générées comme `BETTER_AUTH_SECRET`), `optionalSecrets` pour les secrets facultatifs de production.
4. Ajouter `"kit": ">=0.3.0"` (ou la version courante de rc-kit) à `rc.config.json` et un `.gitattributes` (`* text=auto eol=lf`, copié de `template/.gitattributes`). Un projet déjà sur rc-kit 0.2.x passe à `>=0.3.0` : la clé `infisical` est obligatoire dès 0.3.0.
5. Secrets : créer le projet Infisical du projet (environnements `dev` et `prod`), y reporter les clés de `.dev.vars.example` et `.env.example` avec leurs valeurs (à faire par l'utilisateur, jamais par l'agent), puis écrire son identifiant dans `infisical.projectId` de `rc.config.json`. Ajouter `.infisical-token` au `.gitignore` ; le développeur y dépose le jeton du projet (une ligne, transmis par un canal sûr, jamais dans le chat). Remplacer la clé `onePassword` (ancien `vault` et `items`) par cet `infisical.projectId` ; les noms `dev` → `dev` et `production` → `prod` sont ceux par défaut, `infisical.environments` ne sert qu'à un autre nom.
6. Supprimer `op.config.json` et les gabarits `.env.*.tpl` une fois chaque clé présente dans `.env.example` ou `.dev.vars.example`.

## 2. Scripts

1. Remplacer dans `package.json` : `op:sync` → `rc op:sync`, `secrets:push` → `rc secrets:push`, `deploy*` → `rc deploy <app|all>`, `check:deploy-config` → `rc check:deploy-config`, ajouter `secrets:check` et `audit` (`rc audit`). `dev` = `rc op:sync && turbo run dev`. `lint` commence par `rc check:naming && rc check:deploy-config`.
2. Supprimer les scripts locaux devenus doublons (`scripts/op-sync.ts`, `op-push-secrets.ts`, `deploy*.ts`, `check-deploy-config.ts` et leurs `lib/` s'ils ne servent plus) ; garder les scripts propres au projet.
3. Vérifier en local : `bun run dev` (avec et sans session `infisical login`), `bunx rc secrets:push all --dry-run`, `bunx rc deploy all --dry-run`.

## 3. Règles et Claude

1. Première ligne du CLAUDE.md du projet : `@../_rc-kit/rules/index.md` (chemin relatif, jamais `~/…` : il doit marcher sur macOS, Linux et Windows quel que soit le dossier parent).
2. Retirer du CLAUDE.md ce que les règles communes couvrent déjà (Bun, catalogue, un composant par fichier, artefacts générés, secrets Infisical, nommage Cloudflare générique, Git, Elysia `aot: false`, environnements Wrangler non hérités) ; garder la structure, les commandes et les spécificités du projet.
3. `.claude/settings.json` : `"enabledPlugins": { "rc@rc-kit": true }`.
4. `bunx rc audit` : les points « Outillage » et « Règles » doivent passer.
