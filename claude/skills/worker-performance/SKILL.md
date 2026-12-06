---
name: worker-performance
description: Mesurer et réduire la latence d'une API Elysia + Prisma sur Cloudflare Workers dans un projet React Consulting — traces Workers, état de référence des routes, démarrage d'isolate (API par domaine, patch du runtime Prisma, i18n paresseuse), jointures de relations Prisma, authentification sans relecture, travail différé après la réponse. À utiliser quand on optimise la latence d'une API ou d'un rendu serveur, qu'on porte ces optimisations sur un projet, qu'on démarre un projet qui grossira, ou qu'on hésite à ajouter Hyperdrive.
---

# Performance d'une API sur Workers

Les règles courtes sont dans `node_modules/@react-consulting/kit/rules/performance.md` (section « API sur Workers ») : lis-les d'abord. Ce skill donne la procédure, mesurée sur React Box (`rbx`, novembre 2026) puis portée sur Rihla Stay (`rhs`).

## Ordre des lots

Chaque lot se livre seul, tests au vert, et se prouve par l'état de référence (aucune réponse différente). Ne pas sauter le lot 0 : sans lui, rien ne se mesure.

| Lot | Contenu | Référence |
|---|---|---|
| 0 | Traces Workers, nom du span racine, état de l'isolate, spans des transactions Neon, état de référence des routes | [mesure.md](references/mesure.md) |
| 1 | Patch du runtime edge de Prisma, i18n clé par clé et sans formatjs pour un message sans ICU, contrôle des bundles | [demarrage.md](references/demarrage.md) |
| 2 | Diffusion temps réel, notifications et comptages après la réponse | [authentification-et-ecritures.md](references/authentification-et-ecritures.md) |
| 3 | Session et appartenances en une lecture, caches d'autorisation amorcés depuis ces lignes | [authentification-et-ecritures.md](references/authentification-et-ecritures.md) |
| 4 | `relationJoins` sous une règle centrale, tris départagés, compter au lieu de lister | [base-de-donnees.md](references/base-de-donnees.md) |
| 5 | API chargée par domaine, dépendances lourdes à l'appel | [demarrage.md](references/demarrage.md) |

Le lot 4 ne vaut que sur Postgres : `relationJoins` n'existe pas pour SQLite, donc pour D1. Tout le reste s'applique à un projet D1.

## Ce qui a été essayé puis retiré

- **Hyperdrive** (les deux projets, 13–14 novembre 2026) : en mode hybride (lectures en HTTP Neon, transactions par Hyperdrive), l'ouverture d'une transaction passait de 39–44 ms à 3–4 ms, soit ~20 ms par écriture. Tout passer par Hyperdrive mettait en série les lectures parallèles d'une requête (~85 ms → ~300 ms). Retiré pour garder un seul chemin vers la base et un seul secret. Ne pas le réintroduire sans une mesure nouvelle qui montre un gain d'une autre ampleur.
- **Hôte Durable Object pour l'API et le rendu de l'app** (React Box) : essayé en canari, retiré.

## Résultats de référence

| Mesure | React Box | Rihla Stay |
|---|---|---|
| Construction du client Prisma (patch) | ~45 ms de décodage et ~35 ms de GC en moins par isolate | ~40 ms → ~6 ms |
| Première requête d'un isolate (API par domaine) | non relevé | ~300 ms → ~130 ms (`workerd serve`) |
| Requêtes SQL de l'état de référence (jointures) | 284 lectures rendues éligibles | 1 515 → 1 113 (−27 %), 165 lectures à relations sur 168 en une requête |
| Reconstruction du contexte d'authentification | 9 à 12 allers-retours avant, non relevé après | 13 SQL + 8 KV → 6 SQL, 0 KV |

## Implémentations de référence

Les deux dépôts sont clonés sur les postes de l'équipe. Les chemins sont identiques dans les deux, au préfixe près.

| Sujet | Fichiers |
|---|---|
| Traces | `apps/*/wrangler.jsonc`, `packages/api/src/lib/api/invocation-trace-name.ts`, `packages/api/src/lib/cloudflare/isolate-warmth.ts`, `packages/api/src/lib/api/traced-transactions.ts` |
| État de référence | `packages/api/src/testing/route-sweep.ts`, `route-baseline.ts` et `route-baseline/` (`apps/api/scripts` chez `rhs`, `packages/api/scripts` chez `rbx`) |
| Patch Prisma | `patches/@prisma%2Fclient@<version>.patch`, `scripts/check-prisma-runtime-patch.ts` |
| Bundles | `scripts/assert-worker-bundle-react.ts`, `scripts/lib/unbound-identifier.ts` |
| i18n | `packages/i18n/src/core.ts` |
| API par domaine | `packages/api/src/lib/api/domains.ts`, `request-handler.ts`, `__tests__/api/api-domains.test.ts` |
| Jointures | `packages/db/src/relation-load-policy.ts`, `relation-load-strategy.ts`, `packages/db/scripts/generate-model-metadata.ts` |
| Après la réponse | `packages/api/src/lib/api/api-request-context.ts` (`deferAfterResponse`), `prisma.ts` |
| Authentification | `packages/api/src/lib/auth/liveness.ts`, `session-membership-rows.ts`, `permissions/resolve.ts` |

La documentation d'exploitation de Rihla Stay détaille chaque mesure : `docs/operations/observabilite.md` et `docs/operations/jointures-prisma.md`. Chez React Box : `docs/operations/observability.md` et `docs/operations/dependencies-and-ci.md`.

## Méthode

1. Lis la référence du lot, puis le code du projet de référence le plus proche du tien.
2. Porte, sans recopier ce qui est propre à l'autre projet (préfixe des attributs `<pfx>.*`, domaines de l'API, modèles).
3. Rejoue l'état de référence : 0 réponse différente, puis note le nombre de requêtes SQL avant et après dans la doc du projet, avec la date.
4. Un chiffre de production (traces) se relève après le déploiement, jamais se prédit.
