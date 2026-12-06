## Stack de référence

Un projet n'ajoute pas d'outil hors de cette liste sans le demander. Les versions communes passent par le `catalog` du `package.json` racine.

| Domaine | Choix |
|---|---|
| Runtime et paquets | Bun uniquement (`bun install`, `bun run`, `bunx`), `packageManager: "bun@1.4.4"` au minimum, workspaces Bun, `catalog` racine ; le kit s'installe depuis npm (`@react-consulting/rc-kit`) |
| Plateformes | macOS, Linux (VPS) et Windows, à égalité (voir `code.md`) |
| Orchestration | Turborepo (`turbo run <tâche>`), un `package.json` par workspace |
| Langage | TypeScript 6, vérification par `tsgo --noEmit` (`@typescript/native-preview`) |
| Lint et format | Vite+ : `vp lint` (Oxlint) et `vp fmt` (Oxfmt), une seule config dans le `vite.config.ts` racine, preset `@react-consulting/rc-kit/vite-plus`. Pas de point-virgule, guillemets doubles, `trailingComma: "es5"`, 80 colonnes. Hooks Git dans `.vite-hooks/` (`vp config`, `vp staged`) |
| Hébergement | Cloudflare Workers, configuration `wrangler.jsonc` par Worker |
| Back office et app connectée | TanStack Start (React 19, TanStack Router, TanStack Query) |
| Site public | Astro (SSR sur Worker) ; TanStack Start seulement quand le site partage l'essentiel de son code React avec l'app |
| API | Elysia, client Eden treaty, schémas TypeBox (`t.*`) |
| Authentification | Better Auth |
| Base de données | **Prisma** : D1 via `@prisma/adapter-d1` par défaut, Postgres (Neon) quand le volume ou les besoins relationnels l'exigent. Migrations SQL versionnées, appliquées par Wrangler (D1) ou Prisma Migrate (Postgres). Deux bases séparées, production et `<projet>-dev`, pilotées par la clé `database` de `rc.config.json` et `rc db:*` (voir `docs/rc-config.md` du kit). Pas de Drizzle |
| Composants | **Base UI** (`@base-ui/react`), Tailwind CSS 4, icônes `lucide-react`, toasts `sonner`, `cn()` (`clsx` + `tailwind-merge`) dans `@/lib/utils`. Registre commun `@rc` (voir `ui.md`) |
| Validation partagée | Zod pour les contrats de `packages/shared`, TypeBox pour les routes Elysia |
| E-mails | Cloudflare Email Service (binding `send_email`) |
| IA | Workers AI par `@react-consulting/rc-kit/ai` : binding `AI`, toujours via une AI Gateway nommée `<pfx>-ai-gateway-<env>`, les deux modèles communs du kit |
| Anti-bot | Turnstile, widget `<pfx>-turnstile` |
| Secrets | Infisical (un projet par projet), lus par `rc secrets:pull` (dev) et `rc secrets:push` (production) (voir `secrets.md`) |
| Tests | `bun test` |

Décisions tranchées (novembre 2026) : Prisma plutôt que Drizzle, Base UI plutôt que Radix ou du flottant maison, Vite+ plutôt que Biome/Ultracite. Un projet qui diverge encore est en dette de conformité, pas en exception.

### Données de référence (boîtes mail, rôles, produits, organisation plateforme)

- Une ligne dont le code dépend se déclare dans le code **et** s'insère par une migration SQL versionnée, jouée automatiquement au déploiement (`INSERT … ON CONFLICT DO NOTHING`). Jamais par un seed de production, un script lancé à la main ou une requête directe.
- Une valeur qui change selon l'environnement (domaine mail…) se lit dans une ligne déjà présente de la même table, jamais depuis une variable du poste : une variable manquante retombe sur la valeur locale et écrit des doublons en production.
- Une correction de données (doublon, valeur fausse) suit le même chemin : une migration qui ne touche que les lignes en cause, testée d'abord sur une branche jetable de la base de dev qui reproduit l'état de production.
- Le seed ne sert qu'à amorcer une base vide et aux données de démonstration ; `rc db:seed --production` reste exceptionnel.
