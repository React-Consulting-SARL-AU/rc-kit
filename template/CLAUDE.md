@node_modules/@react-consulting/rc-kit/rules/index.md

# RC Template

Projet généré depuis le modèle de `@react-consulting/rc-kit` : un site public et un back office sur Cloudflare Workers, l'API vit dans l'admin (duo de `rules/architecture.md`).

## Structure

```txt
apps/web     Worker tpl-web-* — site Astro (SSR) ; accueil + formulaire de contact relayé à l'admin
apps/admin   Worker tpl-admin-* — back office TanStack Start, API Elysia /api/*, Better Auth /api/auth/*, médias R2 /media/* ; seul à lire D1, R2 et les secrets

packages/api     app Elysia (routes, schémas TypeBox, Better Auth, e-mails, boîte de dev), client Eden
packages/db      schéma Prisma (D1), migrations SQL, scripts locaux migrate / seed / reset
packages/shared  origines et ports, clés Turnstile publiques, contrat des messages (Zod), locales, thème CSS (tokens)
```

- Le site lit tout par le binding `API` (`apps/web/src/lib/api.ts`). Le formulaire poste sur `POST /api/messages` du site, qui valide le contrat (`@tpl/shared/messages`) et relaie au binding ; `GET /media/*` est relayé de la même façon.
- L'admin route lui-même `/media/*`, `/api/auth/*` et `/api/*` (`apps/admin/src/worker.ts`) et crée un client Prisma par requête depuis `DB` (`withPrismaClient`) ; le reste du code le lit par `prisma` de `packages/api/src/lib/context.ts`.
- Erreurs (Sentry, `rules/observability.md`) : chaque Worker est enveloppé par `withErrorTracking` et relaie le navigateur par `POST /api/telemetry/errors` ; couche mince dans `packages/shared/src/observability/`, inactive hors production.
- Thème : `packages/shared/src/styles/theme.css` relie les tokens sémantiques à la palette (neutre par défaut), importé par les deux apps.

## Commandes

```bash
bun install
bun run bootstrap:local   # apps/admin/.dev.vars, client Prisma, migrations D1 locales, données de démo
bun dev                   # rc secrets:pull puis web http://localhost:4321 + admin http://localhost:3000
bun run lint              # rc check:naming, rc check:deploy-config, vp lint, vp fmt --check
bun run check:types
bun run test
bun run build
bun run db:generate       # après une modification de packages/db/prisma/schema.prisma
bun run db:migrate:new <nom>   # écrit packages/db/migrations/NNNN_<nom>.sql par diff du schéma
bun run db:migrate        # local ; ALLOW_MIGRATE_ON=production bun run db:migrate production pour la prod
bun run db:seed           # données de démo, local uniquement
bun run deploy            # rc deploy all : admin puis web
```

## Spécificités

- Connexion au back office par magic link uniquement (`packages/api/src/lib/auth.ts`) : seules les adresses de la var `ADMIN_EMAILS` reçoivent un lien, la réponse est identique pour les autres et un hook refuse la création de tout autre compte.
- En local, se connecter par la dev toolbar (bouton « Dev » de l'admin) : onglet Environnement, « Lien de connexion », puis « Me connecter » dans la boîte mail.
- Chaque message reçu notifie les `ADMIN_EMAILS` (boîte de dev en local).
- Registre `@rc` : `apps/admin/components.json` pointe sur `http://localhost:4873/r/{name}.json`, servi par `bunx rc registry`.
- Copies du registre : `apps/admin` (`components/ui`, `components/dev-toolbar`, hooks et lib de la barre), `packages/api` (`@rc/dev-inbox-api` dans `src/lib/dev-inbox`) et `packages/shared` (`@rc/theme` → `src/styles/rc-theme.css`, surchargé par `theme.css`). Mise à jour : `bunx shadcn@latest add @rc/<nom> --overwrite` dans le dossier concerné, puis relire le diff.
- L'action « Lien de connexion » de la barre de dev est propre au projet : `apps/admin/src/components/dev-sign-in-links.tsx` et la route `/api/dev/accounts`.
- Production : domaine `example.com`, clé Turnstile `TURNSTILE_SITE_KEY` (`packages/shared/src/edge/turnstile.ts`) et id D1 de `apps/admin/wrangler.jsonc` sont des placeholders (voir README).
