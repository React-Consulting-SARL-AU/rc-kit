@rules/index.md

# rc-kit

Kit commun de projets Cloudflare Workers : les règles que chaque CLAUDE.md importe, le registre de composants `@rc`, la CLI `rc`, le modèle de départ et le plugin Claude Code `rc`.

```txt
rules/            règles communes, importées par les projets (@node_modules/@react-consulting/rc-kit/rules/index.md)
registry/         registre shadcn @rc : composants Base UI en tokens sémantiques, thème, barre de dev (sources hors paquet npm ; public/r et serve.ts y sont, servis par rc registry)
devkit/           CLI rc (bin de @react-consulting/rc-kit) : secrets:pull, secrets:push, secrets:check, db:env, db:migrate, db:seed, db:guard, db:branch, deploy, ci:only, sentry:sourcemaps, check:naming, check:deploy-config, check:commit-message, check:worker-bundle, check:artifacts, check:prisma-client, check:prisma-patch, build:prune-assets, i18n:merge, audit, doctor, kit:migrate, registry, new, dev ; passerelle de dev (@react-consulting/rc-kit/dev-gateway)
presets/          preset Vite+ (@react-consulting/rc-kit/vite-plus), aides de build en JavaScript (@react-consulting/rc-kit/build)
runtime/          code d'exécution des Workers, sans module Node (@react-consulting/rc-kit/ai, @react-consulting/rc-kit/observability/*)
schema/           schéma JSON de rc.config.json
template/         modèle de départ site + admin, copié par rc new (projet autonome, pas un workspace ; son .gitignore s'appelle gitignore, npm retirant les .gitignore)
claude/           plugin Claude Code rc (skills cloudflare-naming, components, new-project, audit, worker-performance, orchestrate ; agents scout, implementer, git-shipper)
.claude-plugin/   marketplace rc-kit (ce dépôt GitHub)
.github/          CI sur Ubuntu, macOS et Windows : kit, puis projet généré par rc new
docs/             contrat rc.config.json
```

## Commandes

```bash
bun install
bun run lint
bun run check:types
bun run test
bun --cwd=registry run check:types
bun --cwd=registry run build      # régénère registry/public/r
bun --cwd=registry run catalog    # régénère registry/CATALOG.md
claude plugin validate claude
```

## Règles propres au kit

- Une règle modifiée ici s'applique à tous les projets au prochain chargement : rester bref, factuel, et ne rien y mettre qui ne vaille que pour un projet.
- Une nouvelle commande `rc` ou un nouvel élément du registre s'accompagne de sa documentation (README du dossier, `CATALOG.md`, skill concerné) et de ses tests.
- `template/` doit toujours passer `bun install`, `bun run check:types`, `bun run lint` et `bun run build` ; `rc new` remplace les jetons `tpl`, `@tpl/`, `rc-template` et `RC Template`, à n'utiliser nulle part ailleurs.
- `registry/public/r` est généré mais versionné : régénérer après toute modification d'un composant.
- rc-kit est un paquet npm (`@react-consulting/rc-kit`) : les projets l'installent en dépendance, pas à côté d'eux. Il doit tourner sur macOS, Linux et Windows : aucun chemin absolu ni `~/…`, règle « Portable » de `rules/code.md`.
- Un changement dont un projet dépend (nouvelle commande, nouvelle clé de `rc.config.json`, contrôle plus strict) se publie : la version vient de semantic-release (voir README, « Publication npm »), et le projet relève sa clé `kit` pour exiger cette version. Une modification des skills augmente aussi `version` dans `claude/.claude-plugin/plugin.json` et `.claude-plugin/marketplace.json`.
