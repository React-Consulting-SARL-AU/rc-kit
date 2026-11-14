# Lots 1 et 5 : démarrage d'isolate

Sur Workers, chaque isolate neuf paie l'évaluation du bundle et la construction de ce que la première requête touche. Ces lots ne réduisent pas le bundle : ils diffèrent l'évaluation.

## Patch du runtime edge de Prisma

Le runtime `wasm-compiler-edge` décode à chaque création de client un graphe de paramétrage (~1,9 Mo en base64url, ~13 500 nœuds) avec un polyfill `Buffer` en JS : ~45 ms de CPU, plus ~35 ms de GC, sur la première requête de chaque isolate API ou jobs.

Le patch (`bun patch @prisma/client`, déclaré dans `patchedDependencies` du `package.json` racine) :

- prend le `Buffer` natif de `nodejs_compat` quand il existe ;
- rend le décodage paresseux : le constructeur ne repère que l'offset de chaque nœud, un nœud n'est matérialisé qu'à sa première lecture (`RbxLazyGraphNodes`, lu par `.at()` dans `inputEdge`/`outputEdge`).

Le résultat est identique arête par arête. Le patch est indexé par **version exacte** et cesse de s'appliquer en silence à la montée suivante : `scripts/check-prisma-runtime-patch.ts`, lancé par `bun run lint`, échoue si `RbxLazyGraphNodes` ou `globalThis.Buffer` manque dans le runtime installé. À chaque montée de Prisma, repatcher en partant du patch de React Box.

## i18n

Un catalogue de plusieurs milliers de clés aplati d'avance bloque le premier rendu d'un isolate froid.

- Résoudre les messages **clé par clé** au premier usage (les clés peuvent contenir des points).
- Un message sans syntaxe ICU (aucun de `{`, `}`, `'`, `<`) est rendu tel quel, sans formatjs : formatjs le rendrait inchangé, et le sauter évite d'initialiser ICU. Première traduction mesurée : 10 ms → 0,35 ms.
- Même règle pour les caches qui trient ou comparent des chaînes sur le chemin du cookie : pas d'`Intl.Collator` ni de `localeCompare` là où une comparaison simple suffit.

## Contrôle des bundles sans front

Un Worker sans React (jobs, mail) qui embarque des gabarits d'e-mail peut référencer `React` sans l'importer : le build passe, l'exécution casse. `scripts/assert-worker-bundle-react.ts --directory dist` (après `wrangler deploy --dry-run --outdir dist`) parcourt chaque module avec `Bun.Transpiler` et échoue sur un identifiant `React` non lié. Le brancher dans `build:cloudflare` de chaque Worker concerné.

## API chargée par domaine

Construire l'app Elysia complète à la première requête coûte toutes les routes, tous les schémas et Better Auth, même pour `GET /auth/providers`.

- Un registre `API_DOMAINS` (`domains.ts`) associe à chaque premier segment après `/api/v1` ses routeurs, importés paresseusement, dans l'ordre de montage de l'app complète.
- `request-handler.ts` construit l'app d'un domaine à sa première requête, avec les mêmes plugins que l'app complète (nom du span, erreurs de validation, limites, enveloppe d'erreur), et la garde pour l'isolate. Un lot oriente chaque sous-requête vers son domaine.
- L'app complète (`server.ts`) ne sert plus que l'OpenAPI et les types (contrat Eden).
- Un test compare l'app complète à la réunion des apps de domaine : routes, méthodes, hooks (fonction, ordre, portée), schémas. Il échoue si un routeur n'est servi par aucun domaine ou si un domaine sert une route d'un autre segment.
- Un nouveau routeur se déclare dans `routes/index.ts` **et** dans `API_DOMAINS`.

Mesuré sur Rihla Stay (`workerd serve`, médianes de 5 isolates neufs) : première requête ~300 ms → ~130 ms ; `auth/providers` 270 → 34 ms ; requête suivante inchangée (2 à 6 ms).

## Dépendances lourdes à l'appel

Importer dynamiquement, au premier appel qui en a besoin : `pdf-lib` et ses polices, `write-excel-file`, `file-type`, le registre des outils MCP, `@elysiajs/openapi` et Scalar, les SDK d'IA, les corpus de documents. Une constante partagée (type de contenu, nom de fichier) sort du module lourd dans un petit module à part, sinon l'importer suffit à tout charger.
