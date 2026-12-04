## Stack de référence

Un projet n'ajoute pas d'outil hors de cette liste sans le demander. Les versions communes passent par le `catalog` du `package.json` racine.

| Domaine | Choix |
|---|---|
| Runtime et paquets | Bun uniquement (`bun install`, `bun run`, `bunx`), `packageManager: "bun@1.4.4"` au minimum (avant, `link:../_rc-kit` est lu comme un lien global), workspaces Bun, `catalog` racine |
| Plateformes | macOS, Linux (VPS) et Windows, à égalité (voir `code.md`) |
| Orchestration | Turborepo (`turbo run <tâche>`), un `package.json` par workspace |
| Langage | TypeScript 6, vérification par `tsgo --noEmit` (`@typescript/native-preview`) |
| Lint et format | Vite+ : `vp lint` (Oxlint) et `vp fmt` (Oxfmt), une seule config dans le `vite.config.ts` racine, preset `@rc/kit/vite-plus`. Pas de point-virgule, guillemets doubles, `trailingComma: "es5"`, 80 colonnes. Hooks Git dans `.vite-hooks/` (`vp config`, `vp staged`) |
| Hébergement | Cloudflare Workers, configuration `wrangler.jsonc` par Worker |
| Back office et app connectée | TanStack Start (React 19, TanStack Router, TanStack Query) |
| Site public | Astro (SSR sur Worker) ; TanStack Start seulement quand le site partage l'essentiel de son code React avec l'app |
| API | Elysia, client Eden treaty, schémas TypeBox (`t.*`) |
| Authentification | Better Auth |
| Base de données | **Prisma** : D1 via `@prisma/adapter-d1` par défaut, Postgres (Neon) quand le volume ou les besoins relationnels l'exigent. Migrations SQL versionnées, appliquées par Wrangler (D1) ou Prisma Migrate (Postgres). Deux bases séparées, production et `<projet>-dev`, pilotées par la clé `database` de `rc.config.json` et `rc db:*` (voir `docs/rc-config.md` de rc-kit). Pas de Drizzle |
| Composants | **Base UI** (`@base-ui/react`), Tailwind CSS 4, icônes `lucide-react`, toasts `sonner`, `cn()` (`clsx` + `tailwind-merge`) dans `@/lib/utils`. Registre commun `@rc` (voir `ui.md`) |
| Validation partagée | Zod pour les contrats de `packages/shared`, TypeBox pour les routes Elysia |
| E-mails | Cloudflare Email Service (binding `send_email`) |
| IA | Workers AI par `@rc/kit/ai` : binding `AI`, toujours via une AI Gateway nommée `<pfx>-ai-gateway-<env>`, les deux modèles communs du kit |
| Anti-bot | Turnstile, widget `<pfx>-turnstile` |
| Secrets | Infisical (un projet par projet), lus par `rc op:sync` (dev) et `rc secrets:push` (production) (voir `secrets.md`) |
| Tests | `bun test` |

Décisions tranchées (novembre 2026) : Prisma plutôt que Drizzle, Base UI plutôt que Radix ou du flottant maison, Vite+ plutôt que Biome/Ultracite. Un projet qui diverge encore est en dette de conformité, pas en exception.
