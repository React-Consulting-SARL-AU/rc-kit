# rc-kit

Kit commun des projets React Consulting : une seule base pour les règles, les composants, l'outillage et le démarrage de projet.

| Dossier | Contenu | Doc |
|---|---|---|
| `rules/` | règles communes (stack, architecture, code, interface, Cloudflare, secrets, runtime, Git) importées par chaque CLAUDE.md | `rules/index.md` |
| `registry/` | registre shadcn `@rc` : 81 éléments Base UI en tokens sémantiques, thème, barre de dev et module `/api/dev/*` | `registry/README.md`, `registry/CATALOG.md` |
| `devkit/` | CLI `rc` : `op:sync`, `secrets:push`, `secrets:check`, `deploy`, `check:naming`, `check:deploy-config`, `audit`, `new` | `devkit/README.md` |
| `presets/` | preset Vite+ `@rc/kit/vite-plus` (`rcFmt`, `rcLint`, `staged`) | `devkit/README.md` |
| `template/` | modèle de départ : Astro + TanStack Start + Elysia + Better Auth + Prisma sur D1 + Base UI + Vite+ | `template/README.md` |
| `claude/` | plugin Claude Code `rc` (skills `cloudflare-naming`, `components`, `new-project`, `audit`) | `claude/README.md` |
| `docs/` | contrat `rc.config.json`, listes de mise en conformité des projets | `docs/` |

## Brancher un projet

1. `"@rc/kit": "link:../_rc-kit"` en devDependency racine, puis `bun install`.
2. `rc.config.json` à la racine (`docs/rc-config.md`).
3. Première ligne du CLAUDE.md : `@~/Projets/_rc-kit/rules/index.md`.
4. `vite.config.ts` : `import { rcFmt, rcLint, staged } from "@rc/kit/vite-plus"`.
5. `bunx rc audit` pour voir ce qui reste.

Plugin Claude Code, une fois par poste :

```bash
claude plugin marketplace add ~/Projets/_rc-kit
claude plugin install rc@rc-kit
```

## Nouveau projet

```bash
bun ~/Projets/_rc-kit/devkit/cli.ts new ~/Projets/<slug> --name <slug> --prefix <pfx> --title "<Titre>"
```

## Publication

rc-kit n'existe aujourd'hui qu'en local. Une fois poussé sur un dépôt GitHub privé : dépendance `github:<owner>/rc-kit#<tag>`, registre `https://raw.githubusercontent.com/<owner>/rc-kit/main/registry/public/r/{name}.json`, marketplace `claude plugin marketplace add <owner>/rc-kit`.
