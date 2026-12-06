# Migrer un projet de Drizzle vers Prisma (D1)

Référence de la cible : `packages/db` d'Fabrikam Motors et de `node_modules/@react-consulting/rc-kit/template`. Objectif : **aucune migration de données**. Les tables D1 existantes restent identiques, seul l'accès change.

## 1. Écrire le schéma Prisma depuis la base réelle

1. Appliquer toutes les migrations existantes en local (`bun run db:migrate`), puis repérer le fichier SQLite de miniflare : `apps/admin/.wrangler/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite`.
2. Créer `packages/db/prisma/schema.prisma` avec les deux générateurs de la référence (`runtime = "bun"` vers `src/generated/prisma`, `runtime = "cloudflare"` vers `src/generated/prisma-cloudflare`) et `datasource db { provider = "sqlite" }`, plus `prisma.config.ts` (base fantôme `file:./.shadow.sqlite`).
3. Introspecter : `bunx prisma db pull --url file:<chemin du .sqlite>` (ou `datasource.url` temporaire dans `prisma.config.ts`).
4. Renommer les modèles en PascalCase et les champs en camelCase **avec** `@@map("<table>")` et `@map("<colonne>")` pour garder les noms SQL. Reprendre les modèles Better Auth tels que Better Auth les attend (`User`, `Session`, `Account`, `Verification`, mappés sur les tables existantes).
5. Vérifier l'égalité stricte : `bunx prisma migrate diff --from-url file:<chemin du .sqlite> --to-schema prisma/schema.prisma --script` doit produire un script vide. Itérer jusqu'à ce que ce soit le cas (types, défauts, index, clés étrangères).

## 2. Migrations

- Garder les fichiers SQL déjà appliqués dans `packages/db/migrations` : Wrangler les suit par nom dans la table `d1_migrations`, ils ne doivent pas changer.
- Supprimer le journal Drizzle (`migrations/meta/`) et `drizzle.config.ts`.
- Reprendre `scripts/new-migration.ts`, `migrate.ts`, `seed.ts`, `reset.ts` et `wrangler.ts` de la référence : une nouvelle migration = diff entre la base fantôme (migrations existantes appliquées) et le schéma, écrite en `NNNN_<nom>.sql`.
- Scripts du `package.json` racine : `db:generate`, `db:migrate:new <nom>`, `db:migrate [local|remote]`, `db:seed`, `db:reset local`.

## 3. Accès aux données

- `packages/db/src/d1.ts` : `createD1PrismaClient(database)` → `new PrismaClient({ adapter: new PrismaD1(database) })`, client instancié **par requête** depuis le binding `DB`.
- Lectures publiques sur réplicas : passer `env.DB.withSession("first-unconstrained")` à l'adaptateur. Vérifier que le type est accepté par `PrismaD1` (sinon un petit adaptateur de type local, testé) ; écritures et back office sur `env.DB`.
- Remplacer chaque requête Drizzle (`select().from()`, `eq`, `and`, `inArray`, `sql\`\``) par l'API Prisma (`findMany`, `where`, `include`, `$transaction`). Les requêtes SQL brutes passent par `$queryRaw` avec gabarit (jamais de concaténation).
- Better Auth : `drizzleAdapter(db, …)` → `prismaAdapter(prisma, { provider: "sqlite" })`.
- Colonnes JSON (`translations`…) : `Json` n'existe pas sur SQLite côté Prisma, garder `String` et parser/valider avec Zod dans `packages/shared` (un seul endroit).

## 4. Nettoyage et vérification

- Retirer `drizzle-orm` et `drizzle-kit` (catalogue et workspaces), ajouter `prisma`, `@prisma/client`, `@prisma/adapter-d1` alignés sur Fabrikam Motors.
- Client généré hors Git (ou commité avec contrôle de fraîcheur si la chaîne de build l'exige).
- `bun run db:generate`, `bun run check:types`, `bun run test`, `bun run build`, `bun run bootstrap:local`, puis parcours manuel du back office et du site (liste, création, édition, suppression de chaque entité ; connexion magic link).
- Avant la production : sauvegarde (`wrangler d1 export <pfx>-d1-prod --remote`), déploiement, contrôle des pages publiques et du back office.
