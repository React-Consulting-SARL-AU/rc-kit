# Lots 2 et 3 : écritures et authentification

## Lot 2 : après la réponse

Une écriture n'attend plus ce qui ne change pas sa réponse : publications temps réel, notifications, comptage d'usage, journaux d'activité non critiques.

`deferAfterResponse(task)` (`api-request-context.ts`) :

- hors contexte de requête ou sans `ExecutionContext` (tests, scripts, crons, e-mail entrant), exécute la tâche tout de suite et l'attend ;
- sinon l'ajoute à une **file ordonnée** propre à la requête, lancée par `waitUntil` une fois la réponse partie. Une tâche qui en diffère une autre l'attend sur place, pour garder l'ordre des appels ;
- exécute chaque tâche dans le contexte de la requête (tenant, utilisateur) et signale ses erreurs sans les propager.

La fermeture de la connexion de la requête attend la fin de la file (`settleAfterResponseTasks`, puis `disconnect`) : sinon une tâche différée écrirait sur un pool fermé.

Restent **attendues** : les révocations (session, accès, appartenance) et leurs invalidations de cache, et tout ce dont la réponse ou la requête suivante du même client dépend. Avec Neon, une tâche différée qui ouvre une transaction prend son propre WebSocket : aucun entrelacement avec la fin du handler.

Tests à écrire : la réponse part avant la tâche, l'ordre des tâches est gardé, une tâche en échec ne casse ni la réponse ni les suivantes, la connexion se ferme après la dernière.

## Lot 3 : authentification sans relecture

Une requête sans cookie de contexte enchaînait 9 à 13 allers-retours vers Postgres et KV pour relire ce qu'elle venait de lire.

- **Une lecture de session complète** : utilisateur, appartenances, organisation, rôles et drapeaux 2FA en une requête (`session-membership-rows.ts`). Avec les jointures du lot 4, `get-session` passe de 6 à 3 requêtes SQL.
- **Caches amorcés depuis ces lignes** (`prime*` dans `liveness.ts` : appartenance, vivacité de l'organisation, politique 2FA de l'organisation, 2FA de l'utilisateur) et permissions résolues sans nouvelle lecture. Un cache ne s'amorce **que** depuis des lignes lues dans Postgres pendant la requête, jamais depuis le cookie ou une valeur fournie par le client.
- **Contrôles indépendants en parallèle**, jamais avant la vérification du HMAC du cookie de contexte.
- **Chaque cache amorcé s'invalide avec sa source.** Piège rencontré sur Rihla Stay : la politique 2FA d'une organisation restait servie jusqu'à 60 s après un changement, parce que l'invalidation de l'accès de l'organisation ne la touchait pas. Pour chaque `prime*`, vérifier qu'un `invalidate*` est appelé par chaque écriture qui change la donnée source, et l'éprouver par un test : lire, écrire en base, invalider, relire.

Chaque garantie de sécurité (utilisateur désactivé, organisation suspendue, appartenance retirée, 2FA exigée) garde son test, écrit avant le changement et inchangé après. Mesurer les allers-retours par un test dédié (`auth-round-trips.test.ts`) : l'état de référence ne compte pas la résolution de session.
