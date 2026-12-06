# Lot 4 : base de données

## Une connexion par requête, un seul chemin

- `neonConfig.poolQueryViaFetch = true` : toute requête hors transaction est un `fetch` HTTP, sans session Postgres à ouvrir (~150 ms de CPU évités par requête, mesuré sur le projet A).
- Un `$transaction` interactif ouvre un WebSocket du pool Neon de la requête. Workers interdit à un objet d'I/O de survivre à la requête qui l'a ouvert : le pool se crée paresseusement par requête (`RequestDatabaseConnection`) et se ferme avec le contexte de la requête, **après** ses tâches différées.
- Le client Prisma, lui, vit dans l'isolate : une fabrique d'adaptateur délègue à la connexion de la requête courante, et le DataLoader de Prisma reste limité à la requête.
- Pas d'Hyperdrive (voir `SKILL.md`).

## `relationJoins` sous une règle centrale

Sans jointure, Prisma lit chaque niveau de relation par une requête de plus : un aller-retour Neon par niveau. `previewFeatures = ["relationJoins"]` charge les relations en une requête (`LEFT JOIN LATERAL` + JSON), mais la preview fait de `join` le défaut de **toute** lecture, ce qui change le SQL et, dans certains cas, le résultat. Une extension `withRelationLoadPolicy` décide donc lecture par lecture.

Une lecture (`findUnique*`, `findFirst*`, `findMany`) prend `join` seulement si :

1. son `select`/`include` contient une relation (`_count` n'en est pas une) ;
2. aucun scalaire **imbriqué** n'est altéré par le chemin JSON : un `Decimal` de plus de 15 chiffres de précision (ou sans `@db.Decimal`) perd ses derniers chiffres (prisma/orm#25639). Au premier niveau, la colonne reste exacte ;
3. l'ordre est déterministe partout où il se voit : au premier niveau, lecture unique, `where` d'égalité sur un unique non nul (ou toutes les colonnes d'un unique composé), ou `orderBy` qui contient un unique non nul ; **chaque relation to-many** sélectionnée a un `orderBy` qui satisfait la même règle. Un tri sur une relation ne départage rien, un unique nullable non plus ;
4. ni `cursor` ni `distinct`, à aucun niveau.

Tout le reste, écritures comprises, reçoit `query` explicitement. Aucun site d'appel ne passe `relationLoadStrategy` lui-même, et aucun `new PrismaClient(...)` n'échappe à l'extension (API, harnais de test, seed, scripts, stack locale) : un test le vérifie.

La règle lit des métadonnées générées du schéma (`generated/model-metadata.ts` : relations et cardinalité, uniques non nuls, uniques composés, scalaires altérés par la jointure), régénérées par `db:generate` après `prisma generate` et contrôlées par le lint comme le client. Coût de la décision : 0,01 à 0,4 µs par lecture.

### Rendre une lecture éligible

Rien à passer à l'appel : donner à chaque liste un `orderBy` qui finit par une clé unique, sans changer l'ordre des lignes qui ne sont pas à égalité :

```ts
orderBy: [{ createdAt: "desc" }, { id: "desc" }]
```

Un helper `withIdTiebreak(orderBy)` couvre les tris paginés. Les ids étant des cuid croissants dans le temps, départager par `id` revient à départager par création : l'effet est invisible en production, mais l'état de référence peut changer sur des données de démo aux ids écrits à la main. Lister ces changements d'ordre dans la doc du projet avant de réécrire l'état.

### Outils

- **Rapport d'éligibilité** (`scripts/relation-joins-report.ts`) : lance les tests avec un observateur et écrit, par fichier, chaque lecture à relations restée en `query` avec sa raison et sa ligne.
- **Vérification** : `RELATION_JOINS_VERIFY=1 bun run test` exécute chaque lecture jointe sous les deux stratégies et échoue au premier écart. C'est le filet contre une règle trop permissive.
- **Types éprouvés** : un test lit chaque type de colonne du schéma sous les deux stratégies (décimaux aux bornes, dates avant 1970, `@db.Date`, `Json` avec entiers au-delà de 2^53, `Char(n)`, listes), sous plusieurs fuseaux. Un nouveau type de colonne s'y éprouve avant d'entrer au schéma.
- **Interrupteur** : `RELATION_JOINS_POLICY_ENABLED = false` renvoie tout en `query`, sans régénération. Retrait complet : l'extension, puis le `previewFeatures`, puis `db:generate` (dans l'autre ordre, le client refuse l'argument).

## Compter au lieu de lister

Chercher les lectures qui chargent des lignes, souvent avec leurs relations, pour n'en garder que le nombre ou une somme, et les remplacer par `count`, `aggregate`, `groupBy` ou `_count`, avec les mêmes filtres et sous le même périmètre de tenant. Une liste plafonnée garde son `take` et n'ajoute un `count` que quand elle est pleine.

Après les jointures, le nombre de requêtes ne baisse plus forcément : le gain est dans les lignes lues pour rien, et il grandit avec le volume. Prouver chaque remplacement par un test qui compare l'ancien et le nouveau résultat sur plusieurs tenants, avec des lignes écartées par chaque filtre, aux bornes des périodes et des plafonds.

Laisser une liste quand elle sert aussi au reste de la réponse, ou quand l'agrégat demanderait plusieurs requêtes ou du SQL brut.
