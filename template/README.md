# RC Template

Modèle de départ de `@react-consulting/rc-kit` : site public Astro et back office TanStack Start sur Cloudflare Workers, API Elysia, Better Auth (magic link), Prisma sur D1, Base UI, Vite+. Il suit les règles de `rules/` du kit.

## Créer un projet

Choisir d'abord un préfixe de 3 lettres qu'aucun autre projet n'utilise, puis, depuis un projet où `@react-consulting/rc-kit` est installé :

```bash
bunx rc new <slug> --name <slug> --prefix <pfx> --title "<Titre>" --account <entité> --account-id <id du compte Cloudflare> --sentry-org <organisation Sentry>
```

`rc new` copie ce dossier (sans `node_modules` ni état local) et remplace les jetons du modèle : préfixe Cloudflare, `account_id`, scope npm des workspaces, slug du projet et titre ; `@react-consulting/rc-kit` est déclaré à la version qui a lancé `rc new`. Le nouveau projet est ensuite autonome : ce README et le CLAUDE.md lui appartiennent.

## Premiers pas

1. **Installer et démarrer en local**

   ```bash
   bun install
   bun run bootstrap:local   # .dev.vars, client Prisma, migrations D1 locales, données de démo
   bun dev
   ```

   Site sur http://localhost:4321, back office sur http://localhost:3000. Le lien de connexion arrive dans la dev toolbar (bouton « Dev » de l'admin).

2. **Projet Infisical** : créer le projet `<slug>` (ou demander son identifiant), avec les environnements `dev` et `prod`, et y mettre une clé par variable de `apps/admin/.dev.vars.example` (`BETTER_AUTH_SECRET`, `TURNSTILE_SECRET_KEY`) et de `secrets.required` d'`apps/admin/wrangler.jsonc`. Écrire l'identifiant dans `infisical.projectId` de `rc.config.json`. `bun dev` écrit ensuite les secrets de l'environnement `dev` par `rc secrets:pull` (CLI `infisical`, connectée par `infisical login`).

3. **Ressources Cloudflare** sur le compte Cloudflare de l'entité (celui de `account_id`), nommées selon la convention :

   ```bash
   bunx wrangler d1 create <pfx>-d1-prod            # reporter l'id dans env.production de apps/admin/wrangler.jsonc, activer la réplication en lecture
   bunx wrangler r2 bucket create <pfx>-media-prod
   ```

   Créer aussi le widget Turnstile `<pfx>-turnstile` (hostnames du site et de l'admin), reporter sa clé publique dans `packages/shared/src/edge/turnstile.ts` et son secret dans l'environnement `prod` du projet Infisical, puis activer le domaine d'envoi de `EMAIL_FROM` dans Cloudflare Email Service.

4. **Domaine** : remplacer `example.com` dans `packages/shared/src/edge/origins.ts` et dans `env.production` des deux `wrangler.jsonc` (routes, `PUBLIC_SITE_URL`, `ADMIN_URL`, `EMAIL_FROM`), ainsi que `ADMIN_EMAILS`.

5. **Sentry** : créer les projets `<pfx>-admin` et `<pfx>-web` dans l'organisation de `sentry.org` (`rc.config.json`), coller le DSN de chacun dans `SENTRY_DSN`, `SENTRY_TUNNEL_DSNS` et `VITE_SENTRY_DSN` / `PUBLIC_SENTRY_DSN` d'`env.production` de son `wrangler.jsonc`, puis mettre `SENTRY_AUTH_TOKEN` dans l'environnement `prod` d'Infisical et dans `build.secrets` de `rc.config.json` : `rc secrets:push all` l'écrit en variable de build Workers Builds des deux Workers.

6. **Mise en production**

   ```bash
   bun run secrets:push admin production
   ALLOW_MIGRATE_ON=production bun run db:migrate production
   bun run deploy   # admin puis web
   ```

Commandes et conventions du projet : [CLAUDE.md](./CLAUDE.md).
