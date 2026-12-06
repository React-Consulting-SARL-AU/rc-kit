## Performance de l'outillage

Le poste et le serveur de dev sont partagés : la RAM est une ressource rare. Un changement d'outillage se mesure avant et après (temps et pic de RAM de tout l'arbre de processus, à froid), jamais à l'intuition.

### Type check

- `"checkers": 1` dans les `compilerOptions` du tsconfig de base et `tsgo --noEmit --pretty false` dans chaque `check:types` (le shell de Bun sous Windows ne comprend pas `${VAR:-1}`) ; `-- --checkers <n>` pour en demander plus ponctuellement. Turbo lance les paquets en parallèle : 4 checkers par paquet multiplient la RAM sans gain réel (un projet est passé de 28 Go à 16 Go).
- Un type qui cherche dans une grande union se réécrit en descente d'arbre. Exemple vécu : les clés i18n `TScopedMessageKey` filtraient les 16 000 clés du catalogue par `Extract<…, \`${Ns}.${string}\`>` à chaque `useTranslations`, soit 70 % du type check ; descendre le catalogue segment par segment a divisé le temps par deux.
- Contraindre un générique par un schéma Zod : `z.core.$ZodType<TOut, TIn>`, jamais `z.ZodType<…>`, qui force la comparaison de toute la classe Zod (−67 % de types créés). À l'exécution, `z.parse(schema, x)` / `z.safeParse(schema, x)` plutôt que les méthodes.
- Un module importé par un front ne tire pas l'implémentation de l'API : une classe ou un type partagé vit dans son propre fichier, pas dans le module qui crée le client Eden. Vérifier avec `tsgo -p <tsconfig> --listFilesOnly` (un site qui n'appelle pas l'API ne doit lister aucun fichier de `packages/api`).
- Pour diagnostiquer : `tsgo --extendedDiagnostics` (instanciations, mémoire), puis `--generateTrace <dossier>` et le temps par fichier et par expression.

### Contrat d'API Eden (API dans son propre Worker)

Quand les fronts ne montent pas l'API (`apps/api` séparé, app mobile), leur client Eden se type sur un **contrat** et non sur l'app Elysia réelle : sinon chaque front revérifie tous les handlers.

- Par routeur : `contract.ts` (ou `<nom>-contract.ts`) porte les schémas de requête et de réponse (`params`, `query`, `body`, `headers`, `response`), que la vraie route reprend par `...xContract.<clé>` ; `contract-routes.ts` reproduit l'arbre (préfixes, chemins, méthodes, `.use`) avec le handler `contractOnly`, sans gardes ni plugins.
- Une réponse inférée du handler (aucun schéma `response`) s'écrit `contractReturning<T>()` avec le type exact ; ne jamais ajouter un schéma `response` pour typer : avec `normalize: "typebox"`, un champ oublié disparaîtrait des réponses.
- Un contrat n'importe que `elysia`, des schémas, `@<projet>/shared/*`, les enums Prisma (`db/enums`, `db/cloudflare/enums` côté edge) et des modules `*-types.ts` / `*-schemas.ts` légers. Un type ou un schéma défini dans un module d'implémentation migre dans un tel module, réexporté depuis l'ancien.
- Un test de types par routeur (`src/type-tests/<nom>-contract.ts`, utilitaire `route-drift.ts`) échoue en nommant la route dès que contrat et implémentation divergent ; le contrat global (`src/api-contract.ts`) se teste segment par segment. `createApiClient` se type sur `typeof apiContract`.
- Les tests qui lisent le code des routes (gardes, permissions) ignorent les fichiers `*contract-routes.ts`, jamais montés.
- Une route ajoutée ou modifiée l'est aussi dans son contrat : `check:types` le rappelle.

### API sur Workers

Mesuré sur deux API Elysia + Prisma en production (novembre 2026). Procédure, chiffres et implémentations de référence : skill `rc:worker-performance`.

- **Mesurer d'abord.** Traces à `head_sampling_rate: 1` sur chaque Worker, à chaque niveau Wrangler ; span racine nommé par motif de route ; état de référence des routes (condensat de réponse et nombre de requêtes SQL par route) rejoué avant et après chaque optimisation : zéro réponse différente exigée.
- **Démarrage d'isolate.** L'API se construit par domaine (registre de domaines, test d'équivalence avec l'app complète) ; les dépendances lourdes (PDF, Excel, MCP, OpenAPI, SDK d'IA) s'importent à l'appel ; le runtime edge de Prisma est patché (décodage paresseux du graphe de paramètres), contrôle dans `bun run lint` ; l'i18n résout clé par clé et rend sans formatjs un message sans syntaxe ICU.
- **Base.** Sur Postgres, `relationJoins` sous une règle centrale (`withRelationLoadPolicy`), jamais par site d'appel : toute liste triée finit par une clé unique (`[{ createdAt: "desc" }, { id: "desc" }]`). Une lecture qui ne garde qu'un nombre ou une somme devient un `count`, `aggregate` ou `groupBy`.
- **Authentification.** Session, appartenances, rôles et drapeaux 2FA en une lecture ; les caches d'autorisation s'amorcent seulement depuis ces lignes, et chaque cache amorcé s'invalide avec sa source.
- **Écritures.** Temps réel, notifications et comptages partent après la réponse (`deferAfterResponse` : file ordonnée, `waitUntil`) ; les révocations restent attendues ; la connexion de la requête se ferme après la file.

### Serveurs de dev

- Tout serveur Vite+ (`vp dev`, `astro dev`) se lance avec `MIMALLOC_ALLOW_THP=0` : sans cela, l'allocateur de Rolldown (mimalloc) marque ses arènes pour les huge pages transparentes et `khugepaged` les gonfle à ~1,2 Go par serveur en quelques minutes. `MIMALLOC_ALLOW_LARGE_OS_PAGES` ne suffit pas ; vérifier avec `AnonHugePages` dans `/proc/<pid>/smaps_rollup` après plusieurs minutes, pas au démarrage.
- `wrangler dev` reçoit `GOGC=50` : son bundler esbuild (Go) garde sinon le double de sa mémoire utile (~350 Mo par Worker).
- Le reste se paie par Worker démarré (~1 Go chacun : serveur de dev + workerd), pas par Turbo : les presets de `rc dev` ne lancent par défaut que ce dont la journée de travail a besoin.
- Les Workers sans front (`jobs`, `mail`…) se déclarent `"host": "<worker wrangler toujours lancé>"` dans `dev.targets` : `rc dev` les exécute dans le `wrangler dev` de leur hôte (un seul Node, esbuild et workerd), qui lit `RC_DEV_HOSTED` et ajoute leur config (`--config ../<nom>/wrangler.jsonc`, la config locale). Seul l'hôte garde un port ; crons et e-mails de test passent par l'explorateur local de ce port (`/cdn-cgi/local/explorer/api/local/scheduled?worker=…`, `…/local/email/routing/send?worker=…`). Wrangler ne transmet aux configs secondaires ni `--var` ni `--env-file` : leurs variables locales vivent dans la config et leurs secrets dans `.dev.vars`.
