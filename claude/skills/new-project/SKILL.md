---
name: new-project
description: Démarrer un nouveau projet React Consulting (site public + back office sur Cloudflare Workers) à partir du modèle rc-kit avec `rc new` — Astro, TanStack Start, Elysia, Better Auth, Prisma sur D1, Base UI, Vite+. À utiliser quand l'utilisateur veut créer un nouveau site client, un nouveau produit ou un nouveau monorepo.
disable-model-invocation: true
---

# Nouveau projet

Le modèle vit dans `~/Projets/_rc-kit/template` et suit `~/Projets/_rc-kit/rules/architecture.md` (duo `apps/web` + `apps/admin`, API dans l'admin).

1. **Cadrer.** Demande le slug du projet (`kebab-case`), son titre, le compte Cloudflare (`react-consulting` par défaut, `paperlessia`) et si le duo site + admin suffit. Si l'utilisateur décrit un produit qui coche les critères de découpage de `rules/architecture.md` (app mobile, tâches de fond lourdes, temps réel), signale-le avant de générer.
2. **Préfixe.** Propose un préfixe de 3 lettres libre (table de `rules/cloudflare.md`), fais-le valider, ajoute-le à la table.
3. **Générer.**

   ```bash
   bun ~/Projets/_rc-kit/devkit/cli.ts new ~/Projets/<slug> --name <slug> --prefix <pfx> --title "<Titre>"
   ```

4. **Installer et vérifier** dans le nouveau dossier : `bun install`, `bun run db:generate`, `bun run bootstrap:local`, `bun run lint`, `bun run check:types`, `bun run build`.
5. **Ce que l'utilisateur fait lui-même** (donne-lui la liste exacte, ne le fais pas sans demande explicite) :
   - créer les notes 1Password `<slug>` et `<slug>-prod` dans le coffre « DEV - React Consulting » avec les champs de `.dev.vars.example` ;
   - créer les ressources de production (`<pfx>-d1-prod`, `<pfx>-r2-media-prod`, widget `<pfx>-turnstile`, domaine d'envoi d'e-mails) et reporter l'id D1 dans `apps/admin/wrangler.jsonc` ;
   - créer le dépôt Git distant.
6. Rappelle que le CLAUDE.md du projet importe déjà les règles communes : n'y ajoute que ce qui est propre au projet.
