# Lot 0 : mesurer

Aucun comportement ne change. Le lot rend la latence visible en production et fige un état de départ local.

## Traces Workers

Dans chaque `wrangler.jsonc` du projet, **au niveau local et dans chaque `env.*`** :

```jsonc
"observability": {
  "enabled": true,
  "traces": { "enabled": true, "head_sampling_rate": 1 },
},
```

Les traces couvrent sans code chaque invocation, chaque `fetch` sortant (Neon en HTTP), chaque binding (KV, R2, Durable Object, limiteur) et les appels entre Workers, réunis dans une seule trace. Échantillonnage de tête à 1 tant que le volume est faible ; à partir de décembre 2026, journaux et traces consomment l'enveloppe Observability (50 Go/mois inclus sur Paid). Si l'ingestion approche, baisser d'abord les Workers web (site, puis app).

## Span racine nommé par route

Sans nom, toutes les requêtes d'un Worker s'agrègent sous un seul span. Un plugin Elysia monté en tête de chaque app (`invocationTraceNamePlugin`) renomme le span racine d'après le motif de route : `GET /api/v1/reservations/:id`. Le premier nom posé gagne : un lot (`POST /batch`) garde le sien.

`tracing` (de `cloudflare:workers`) s'enregistre de façon **synchrone** dans le point d'entrée du Worker : un import dynamique n'est pas encore résolu à la première requête d'un isolate.

## État de l'isolate

Attributs posés sur le span racine (`isolate-warmth.ts`) : `<pfx>.isolate.cold`, `<pfx>.isolate.invocation`, `<pfx>.isolate.age_s`, et un `<pfx>.module.<nom>.cold` par module chargé paresseusement. Lent seulement à froid : chargement de l'app. Lent aussi à chaud : première connexion sortante.

L'horloge de workerd n'avance qu'aux entrées-sorties : le calcul pur affiche 0 ms et se compte dans le span d'I/O suivant. Comparer avec le *CPU time* de l'invocation.

## Transactions Neon

Hors transaction, Neon passe en HTTP (`neonConfig.poolQueryViaFetch = true`) et se voit en `fetch`. Un `$transaction` ouvre un WebSocket que workerd ne trace pas. `traceTransactions` enveloppe l'adaptateur de la requête et ajoute `neon.transaction.open` (poignée de main, auth, `BEGIN`, attribut `new_connection`) et `neon.transaction` (jusqu'au `COMMIT`/`ROLLBACK`). Ordre de grandeur mesuré : 39–44 ms par ouverture.

Requêtes utiles dans le Query Builder (jeu Traces, filtre `service.name`) : médiane et p90 de `durationMS` par `name` ; les mêmes par `<pfx>.isolate.cold` ; `neon.transaction.open` par `new_connection`.

## État de référence des routes

Un script rejoue chaque route GET de l'API sur le jeu de démonstration et enregistre, par requête : acteur, chemin, motif, statut, **nombre d'instructions SQL** envoyées au pilote `pg` (un aller-retour Neon en production), nombre d'opérations Prisma, condensat de la réponse.

- `route-baseline` compare et sort en erreur dès qu'une réponse diffère ; un nombre de requêtes qui change est seulement affiché, avec le total avant et après.
- `route-baseline:write` réécrit l'état, seulement avec une raison (réponse qui change volontairement, route ajoutée).

Conditions du déterminisme, toutes nécessaires :

- horloge simulée pendant le seed (une seconde par opération Prisma) pour des horodatages distincts ;
- pour chaque requête : horloge figée, UUID et aléa propres, caches d'authentification vidés, pour qu'une route ne déplace pas les suivantes ;
- cuid normalisés (horodatage et compteur gardés, empreinte et aléa retirés) avant le condensat ;
- chaque GET passe par l'app de son domaine, comme en production.

La résolution de session de Better Auth n'y est pas comptée : la mesurer par un test dédié (`auth-round-trips.test.ts`).

Relever le top 15 des routes par requêtes SQL. Un grand écart entre SQL et opérations Prisma signale des lectures à relations chargées niveau par niveau (lot 4).
