---
name: new-project
description: Démarrer un nouveau projet (site public + back office sur Cloudflare Workers) à partir du modèle de `@react-consulting/rc-kit` avec `rc new` — Astro, TanStack Start, Elysia, Better Auth, Prisma sur D1, Base UI, Vite+. À utiliser quand l'utilisateur veut créer un nouveau site client, un nouveau produit ou un nouveau monorepo.
disable-model-invocation: true
---

# Nouveau projet

Le kit est un paquet npm, `@react-consulting/rc-kit`, installé dans le projet de référence (`node_modules`). Le modèle vit dans `node_modules/@react-consulting/rc-kit/template` et suit `node_modules/@react-consulting/rc-kit/rules/architecture.md` (duo `apps/web` + `apps/admin`, API dans l'admin).

1. **Cadrer.** Demande le slug du projet (`kebab-case`), son titre, l'entité (clé `account`, la même que dans les autres projets de l'entité) et donc le compte Cloudflare et l'organisation Sentry (voir `rules/cloudflare.md`) et si le duo site + admin suffit. Si l'utilisateur décrit un produit qui coche les critères de découpage de `rules/architecture.md` (app mobile, tâches de fond lourdes, temps réel), signale-le avant de générer.
2. **Préfixe et compte.** Propose un préfixe de 3 lettres et fais confirmer à l'utilisateur qu'aucun autre projet ne l'utilise. Demande l'identifiant du compte Cloudflare de l'entité (32 caractères hexadécimaux, dans l'URL du tableau de bord), ou utilise `CLOUDFLARE_ACCOUNT_ID` s'il est défini.
3. **Générer.**

   ```bash
   # depuis un projet où @react-consulting/rc-kit est installé
   bunx rc new <slug> --name <slug> --prefix <pfx> --title "<Titre>" --account <entité> --account-id <id> --sentry-org <organisation Sentry>
   ```

4. **Installer et vérifier** dans le nouveau dossier : `bun install`, `bun run db:generate`, `bun run bootstrap:local`, `bun run lint`, `bun run check:types`, `bun run build`.
5. **Ce que l'utilisateur fait lui-même** (donne-lui la liste exacte, ne le fais pas sans demande explicite) :
   - créer le projet Infisical `<slug>` (environnements `dev` et `prod`) avec une clé par variable de `.dev.vars.example` et `.env.example`, ou demander son identifiant, puis l'écrire dans `infisical.projectId` de `rc.config.json` (la valeur reste factice tant que ce n'est pas fait) ;
   - créer les ressources de production (`<pfx>-d1-prod`, `<pfx>-media-prod`, widget `<pfx>-turnstile`, domaine d'envoi d'e-mails) et reporter l'id D1 dans `apps/admin/wrangler.jsonc` ;
   - créer le dépôt Git distant.
6. Rappelle que le CLAUDE.md du projet importe déjà les règles communes : n'y ajoute que ce qui est propre au projet.
