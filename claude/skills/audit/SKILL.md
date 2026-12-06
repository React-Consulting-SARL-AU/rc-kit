---
name: audit
description: Auditer un projet contre les règles communes de @react-consulting/rc-kit (stack Prisma, Base UI, Vite+, nommage Cloudflare, secrets Infisical, CLI rc, registre @rc) et produire ou exécuter le plan de mise en conformité. À utiliser quand l'utilisateur demande si un projet est conforme, veut le mettre aux normes, migrer de Drizzle vers Prisma, de Biome vers Vite+, vers Base UI ou vers la CLI rc.
---

# Audit et mise en conformité

1. **Mesurer.** À la racine du projet : `bunx rc audit --format md` (si `@react-consulting/rc-kit` n'est pas encore installé : `bun node_modules/@react-consulting/rc-kit/devkit/cli.ts audit --format md`). Le rapport liste chaque écart avec une piste de correction.
2. **Planifier.** Regroupe les écarts par chantier, dans cet ordre (chaque chantier = un commit ou une PR, l'application reste fonctionnelle entre deux) :
   1. Règles et outillage : `rc.config.json`, `@react-consulting/rc-kit`, import des règles dans CLAUDE.md, scripts locaux remplacés par `rc` → `references/adopt-rc-kit.md`.
   2. Lint et format : Biome → Vite+ → `references/migrate-biome-to-vite-plus.md`.
   3. Nommage Cloudflare : ressources locales renommées, legacy déclarés → skill `rc:cloudflare-naming`.
   4. Base de données : Drizzle → Prisma → `references/migrate-drizzle-to-prisma.md`.
   5. Interface : Base UI, tokens sémantiques, registre `@rc` → `references/migrate-ui-to-rc.md`.
3. **Exécuter** un chantier à la fois, seulement sur demande. Après chacun : `bun run lint`, `bun run check:types`, `bun run test`, `bun run build`, puis `bunx rc audit` pour constater l'écart résorbé.
4. **Ne jamais** renommer ou recréer une ressource Cloudflare de production, pousser des secrets ou déployer sans accord explicite de l'utilisateur ; ne pas committer sans demande.
5. Si une règle de rc-kit s'avère inadaptée en cours de route, propose de modifier la règle dans `node_modules/@react-consulting/rc-kit/rules` plutôt que d'ajouter une exception silencieuse dans le projet.
