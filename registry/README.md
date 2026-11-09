# Registre `@rc`

Registre [shadcn](https://ui.shadcn.com/docs/registry) des composants communs aux projets React Consulting : primitives Base UI (`@base-ui/react`) en Tailwind CSS 4, **tokens sémantiques uniquement** (contrat de `rules/ui.md`), le thème qui déclare ces tokens, la barre de dev et son plugin API.

Un composant installé est **copié** dans le projet, qui le possède ensuite. Une amélioration utile à tous remonte ici (voir « Contribuer »).

- Liste des éléments, rôle et dépendances : [`CATALOG.md`](./CATALOG.md) (généré).
- Sources : `src/ui` (composants), `src/lib`, `src/hooks`, `src/blocks/dev-toolbar`, `src/styles/theme.css`.
- Manifeste : `registry.json` (schéma officiel shadcn, nom `rc`) ; sortie publiée : `public/r/*.json` (générée **et** versionnée).

## Installer un élément dans un projet

### 1. `components.json` du projet

Les éléments dépendent les uns des autres sous la forme `@rc/<nom>` : le projet doit donc déclarer l'espace de noms `@rc`. Les alias doivent être exactement ceux-ci (les composants importent `@/lib/utils`, `@/components/ui/<nom>`, `@/hooks/<nom>`) et le `tsconfig.json` doit mapper `@/*` vers `./src/*`.

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/styles/app.css",
    "baseColor": "neutral",
    "cssVariables": true,
    "prefix": ""
  },
  "iconLibrary": "lucide",
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  },
  "registries": {
    "@rc": "http://localhost:4873/r/{name}.json"
  }
}
```

### 2. Servir le registre en local

shadcn n'accepte dans `registries` ni chemin local ni URL `file://` (vérifié avec shadcn 4.23 : le chemin est préfixé par `https://ui.shadcn.com/r/`, `file://` répond « not implemented »). Le registre se sert donc en HTTP sur la machine :

```bash
bunx rc registry   # depuis un projet : http://127.0.0.1:4873/r/{name}.json (--port ou RC_REGISTRY_PORT pour changer de port)
```

Depuis rc-kit lui-même : `bun --cwd=registry run serve`. Le registre servi est celui du clone `_rc-kit` : une modification d'un composant se voit tout de suite, après `bun --cwd=registry run build`.

Puis, dans le projet (dans un autre terminal) :

```bash
bunx shadcn@latest add @rc/theme @rc/utils
bunx shadcn@latest add @rc/button @rc/field @rc/select @rc/sheet @rc/form-sheet @rc/query-view
bunx shadcn@latest add @rc/dev-toolbar
```

shadcn résout les dépendances `@rc/*`, installe les paquets npm avec Bun et écrit les fichiers sous `src/components/ui`, `src/lib`, `src/hooks`, `src/components/dev-toolbar`.

Un fichier JSON se donne aussi par son chemin (`bunx shadcn@latest add ../_rc-kit/registry/public/r/badge.json`), mais seulement pour un élément sans dépendance `@rc/*` ou dans un projet qui déclare déjà `@rc` : sinon shadcn répond `Unknown registry "@rc"`.

### 3. Variante sans clone local

Sur une machine sans `_rc-kit`, le fichier brut de la branche `main` remplace l'URL locale :

```json
"registries": {
  "@rc": "https://raw.githubusercontent.com/React-Consulting-SARL-AU/rc-kit/main/registry/public/r/{name}.json"
}
```

Les commandes `bunx shadcn@latest add @rc/<nom>` restent identiques. Si le dépôt est privé, shadcn accepte des en-têtes d'authentification par registre (`"@rc": { "url": "…", "headers": { "Authorization": "Bearer ${GITHUB_TOKEN}" } }`) ; à valider avant de s'en servir.

## Le thème : relier les tokens à la palette du projet

`@rc/theme` écrit `src/styles/rc-theme.css` : un bloc `@theme` qui déclare **tous** les tokens du contrat (`paper`, `surface`, `ink`…`ink-4`, `line`, `line-strong`, `accent*`, `danger*`, `success*`, `warn*`, `night*`, `chalk*`, `font-sans`, `font-display`, `radius-sm|md|lg`) avec des valeurs neutres, plus les animations des composants (`shimmer`, `fade-in`, `pop-in`, `rise`, `sheet-up`), les utilitaires `reveal`, `shimmer`, `pb-safe` et `--ease-out-expo`.

Le CSS principal du projet l'importe juste après Tailwind, puis surcharge ce qui lui est propre dans son propre `@theme` (la dernière déclaration gagne) :

```css
@import "tailwindcss";
@import "./rc-theme.css";

@theme {
  --color-paper: #f4f4f2;
  --color-ink: #101010;
  --color-accent: #d81f26;
  --color-accent-deep: #ad1219;
  --color-accent-soft: #f4c9cb;
  --color-danger: #b42318;
  --font-display: "Khand", "Arial Narrow", sans-serif;
  --radius-sm: 0;
  --radius-md: 0;
  --radius-lg: 0;
}
```

Les composants n'utilisent que ces tokens (`bg-surface`, `text-ink-2`, `border-line`, `rounded-md`…) : jamais une couleur de palette ni une valeur arbitraire de couleur ou de rayon. Une marque à angles droits met les trois rayons à `0`, une marque à titres en capitales le fait dans ses propres titres.

Hormis la couleur de sélection et la réduction des animations (`prefers-reduced-motion`), `rc-theme.css` ne pose pas de styles de base sur `html`/`body` (fond `paper`, police, focus global) : c'est au projet de le faire dans son `@layer base`.

## Textes et langue des composants

Les composants qui affichent du texte (Annuler, Enregistrer, Réessayer, états d'erreur, éditeur…) le lisent dans `@rc/ui-labels`, en français par défaut, avec la locale `fr-FR` pour les dates et nombres. Un projet multilingue branche son i18n à la racine :

```tsx
<UiLabelsProvider labels={{ locale: "en-GB", cancel: t("common.cancel"), save: t("common.save") }}>
  <App />
</UiLabelsProvider>
```

Les groupes `editor` et `devToolbar` se surchargent clé par clé (`labels={{ devToolbar: { inbox: t("devtools.inbox") } }}`) ; les clés non données gardent le français.

À monter aussi à la racine : `TooltipProvider` (`@rc/tooltip`), `Toaster` (`@rc/toaster`, sonner) et un `QueryClientProvider` pour `query-view`, `stale-notice` et la barre de dev.

### Erreurs du projet dans `error-state` et `query-view`

Par défaut, `ErrorState` lit `status` sur l'erreur ou sa `cause` (401/403 → accès refusé, 404 → introuvable) et n'affiche que des textes génériques. Un projet dont l'API renvoie ses propres erreurs (classe maison, message déjà traduit) branche ses lecteurs une fois, à la racine :

```tsx
<ErrorReadersProvider
  readers={{
    kindOf: (error) => (isForbidden(error) ? "forbidden" : isNotFound(error) ? "notFound" : "error"),
    messageOf: (error) => apiMessage(error) ?? undefined,
  }}
>
  <App />
</ErrorReadersProvider>
```

Le message de l'API n'est jamais affiché sur un refus (403) : le texte générique ne dit rien de ce qui existe. Une prop `message` explicite reste prioritaire. `details` (pile technique) est activé par défaut en `vite dev` (`import.meta.env.DEV`) et désactivé en production. `tone="dark"` (ou `errorProps={{ tone: "dark" }}` sur `QueryView`) pose l'état sur les surfaces `night`.

## TanStack Start : `optimizeDeps`

Sous `vite dev`, une dépendance découverte au premier rendu SSR (un sous-chemin `@base-ui/react/*` importé par un composant, `sonner`) fait ré-optimiser Vite au milieu de la requête : la première page répond 500 et le client peut charger deux copies de React. Déclarer d'avance, côté client **et** SSR, chaque sous-chemin Base UI que les composants installés importent, plus `sonner` :

```ts
// Found only on the first render, they would make Vite re-optimize mid-request and serve a 500 once.
const EAGER_DEPS = [
  "@base-ui/react/avatar",
  "@base-ui/react/checkbox",
  "@base-ui/react/dialog",
  "@base-ui/react/popover",
  "@base-ui/react/select",
  "@base-ui/react/switch",
  "@base-ui/react/tabs",
  "@base-ui/react/tooltip",
  "@base-ui/react/use-render",
  "sonner",
]

export default defineConfig({
  optimizeDeps: { include: EAGER_DEPS },
  environments: { ssr: { optimizeDeps: { include: EAGER_DEPS } } },
})
```

La liste suit les composants du projet : `grep -rhoE '@base-ui/react/[a-z-]+' src | sort -u` la donne.

## Barre de dev (`@rc/dev-toolbar`) et API (`@rc/dev-inbox-api`)

Fusion des barres de dev d'Fabrikam Motors et de Contoso. En local (`ENVIRONMENT=local`), aucun e-mail ne part : chacun est rangé dans R2 sous `dev-inbox/` et lisible dans la barre (liste, message rendu dans une iframe sandboxée, liens d'action — connexion, invitation, réinitialisation — ouvrables en un clic). Onglet Environnement : valeurs utiles, liens, vidage du cache TanStack Query.

Côté admin, `<DevelopmentDevtools />` dans la racine, sous le `QueryClientProvider`. Il ne rend rien hors `vite dev` et charge à la demande `project-dev-toolbar.tsx`, la composition propre au projet : ce fichier et tout ce qu'il importe (client d'API, auth, panneaux) ne sont **pas émis** dans le build de production (`import.meta.env.DEV` replié). C'est donc là, et non dans la racine, que vont les panneaux du projet :

```tsx
// src/components/dev-toolbar/project-dev-toolbar.tsx : le projet le possède
export function ProjectDevToolbar(props: DevToolbarProps) {
  const me = useQuery({ ...meQueryOptions(), retry: false, throwOnError: false })

  return (
    <DevToolbar
      {...props}
      apiBase="/api/v1/dev"
      bottomOffset="var(--spacing-tabbar)"
      environmentActions={<SendSignInLinkButton />}
      environmentEntries={[{ label: "Session", value: me.data?.user.email ?? "—" }]}
      extensions={[{ id: "accounts", label: "Comptes", icon: CircleUser, panel: <AccountsPanel /> }]}
      launcherAddon={<StopImpersonatingButton />}
    />
  )
}
```

- `bottomOffset` (sous `lg`) et `desktopBottomOffset` (à partir de `lg`) : place laissée sous la barre, pour une barre d'onglets mobile ou une barre d'enregistrement collante (toute longueur CSS, `var(--…)` compris) ; `className` pour ajuster le `z-index`.
- `environmentEntries` : lignes que seul le navigateur connaît (compte connecté), affichées après celles du serveur.
- Textes : groupe `devToolbar` de `UiLabels` ; chargement et erreurs passent par `QueryView` (ton sombre).
- `bunx shadcn@latest add @rc/dev-toolbar --overwrite` écrase aussi `project-dev-toolbar.tsx` : refuser ce fichier ou le restaurer depuis git.

Les panneaux propres à un projet (changement de compte Better Auth, faux e-mails ou WhatsApp entrants d'AW) ne sont pas dans le registre. Les props passées à `DevelopmentDevtools` sont toujours transmises à `ProjectDevToolbar` (compatibilité), mais tout ce qui est passé depuis la racine reste dans le bundle de production.

Côté API, `bunx shadcn@latest add @rc/dev-inbox-api` (lancé dans le paquet de l’API, avec un `components.json` en `"tsx": true` dont les alias `@/` se résolvent : `"paths": { "@/*": ["./src/*"] }` dans son tsconfig, sinon shadcn 4.23 refuse ; sans `tsx`, il convertit les fichiers en `.js`) écrit `src/lib/dev-tools-contract.ts` et `src/lib/dev-inbox/{store,routes,send}.ts`, en imports relatifs :

```ts
import { devRoutes } from "./lib/dev-inbox/routes"
import { bindingDeliver, createDevAwareSender } from "./lib/dev-inbox/send"
import { createR2DevInbox } from "./lib/dev-inbox/store"

const isLocal = () => env.ENVIRONMENT === "local"
const inbox = () => createR2DevInbox(env.MEDIA)

export const sendEmail = createDevAwareSender({
  deliver: bindingDeliver(env.EMAIL, { email: env.EMAIL_FROM, name: env.APP_NAME }),
  inbox,
  isLocal,
})

export const api = new Elysia({ aot: false, prefix: "/api" }).use(
  devRoutes({
    isLocal,
    inbox,
    environment: (request) => ({
      environment: env.ENVIRONMENT,
      entries: [{ label: labelsFor(request).sender, value: env.EMAIL_FROM }],
      links: [{ label: "Ouvrir le site", href: env.PUBLIC_SITE_URL }],
    }),
  })
)
```

`environment()` reçoit la `Request` : ses libellés peuvent suivre la langue de la requête (`Accept-Language`, cookie). `createR2DevInbox` accepte tout `R2Bucket` (le binding des médias ou des fichiers, en local miniflare) ; `createMemoryDevInbox` sert aux tests. Le garde 404 est un hook local au plugin : il ne touche pas les autres routes de l'API. Quand le contrat doit vivre dans `packages/shared`, y déplacer `dev-tools-contract.ts` et corriger les deux imports.

### Contrat `/api/dev/*`

Types dans `dev-tools-contract.ts`. Toutes les routes répondent **404 `{ "message": "Not Found" }` hors `ENVIRONMENT=local`**, sans révéler leur existence.

| Méthode | Chemin | Réponse |
| --- | --- | --- |
| GET | `/api/dev/environment` | `DevEnvironment` : `{ environment, entries: { label, value }[], links: { label, href }[] }` |
| GET | `/api/dev/inbox` | `DevInboxSummary[]` du plus récent au plus ancien : `{ id, to, subject, receivedAt, readAt }` |
| DELETE | `/api/dev/inbox` | `{ ok: true }`, boîte vidée |
| GET | `/api/dev/inbox/:id` | `DevInboxMessage` (résumé + `html`, `text`) ou 404 |
| GET | `/api/dev/inbox/:id/html` | `text/html` : le HTML du message, ou son texte échappé dans un `<pre>` |
| POST | `/api/dev/inbox/:id/read` | `{ ok: true }`, `readAt` posé |

Stockage : un objet `dev-inbox/<id>.json` par message, résumé en `customMetadata.summary` pour lister sans tout lire, 100 messages au plus.

## Dernières remontées des projets (novembre 2026)

Améliorations reprises d'Fabrikam Motors et de Contoso, APIs rétrocompatibles sauf mention :

- `dev-toolbar` : textes `UiLabels.devToolbar`, `QueryView`, `bottomOffset` / `desktopBottomOffset` / `className`, `environmentEntries`, composition `project-dev-toolbar.tsx` hors production.
- `dev-inbox-api` : `environment(request)` ; `sort` sur copie au lieu de `toSorted` (lib ES2023 inutile).
- `toaster` : icônes Lucide, `closeButtonAriaLabel` depuis `UiLabels.close`.
- `checkbox` : `CHOICE_ROW_CLASS_NAME` couvre aussi `:disabled` natif.
- `localized-field` : noms de langue `Intl.DisplayNames` avec majuscule initiale.
- `error-state` / `query-view` : `ErrorReadersProvider`, `details` par défaut en dev, jamais le message de l'API sur un 403, `tone="dark"`.
- `rich-text-editor` : `isAllowedLink` (validateur de liens injectable, `isSafeLink` par défaut).
- `swatch-picker` : `keepCurrent` garde une couleur enregistrée hors palette comme première pastille (`UiLabels.currentColor`).
- `avatar` : `width` / `height` sur l'image. `date-range-picker` : `summaryFormat`.
- Depuis Rihla Stay : `calendar`, `calendar-popover`, `date-picker` et `calendar-days` ; `date-range-picker` réécrit dessus ; `select` exporte `SHEET_POSITIONER_CLASS_NAME`, `SHEET_POPUP_CLASS_NAME` et `SHEET_BACKDROP_CLASS_NAME`.
- Placeholders en `ink-3` au lieu d'`ink-4`, pour le contraste AA : `input`, `textarea`, `select`, `combobox`, `search-select`, `rich-text-editor`.
- Depuis Contoso : `FieldGroup`, `Field` avec `htmlFor` facultatif, `badge` et `highlight` (style dans `rc-theme.css`, attribut `data-field-highlight`), `Select` en feuille du bas sous `sm` avec `defaultValue` et `onValueChange` facultatif, `Switch` avec `defaultChecked` et `id` facultatif, `Sheet` avec `icon` et `[data-autofocus]`, `Tabs` avec `keepMounted`.

Changements de comportement à vérifier en reprenant ces éléments (`--overwrite`, relire le diff) :

- `useFieldControl(undefined)` renvoie désormais l'`id` et le libellé du `Field` englobant : un contrôle sans `id` dans un `Field` prend l'`id` du champ (deux contrôles sans `id` dans un même `Field` partageraient le même `id` : leur en donner un).
- `useControlAria` renvoie aussi `id` ; un composant qui l'étale (`{...aria}`) après son propre `id` doit retirer le sien (fait dans `combobox`, `search-select`).
- `ErrorState` montre les détails techniques en `vite dev` sans `details` explicite ; passer `details={false}` pour l'ancien rendu.
- `DevToolbar` : position basse identique sur téléphone ; entre `sm` et `lg`, la barre garde la marge de zone sûre (0,75 rem) au lieu de 1 rem.
- `SwatchPicker` compare les couleurs sans tenir compte de la casse.
- `dev-toolbar` ajoute le fichier `project-dev-toolbar.tsx` et dépend de `@rc/query-view` ; `toaster` dépend de `lucide-react`.
- Fabrikam Motors : `ProjectDevToolbar` peut adopter la version du registre (props `bottomOffset="var(--spacing-tabbar)"`, `className="z-40"`), `error-state` peut remplacer ses imports `@/lib/api/errors` par un `ErrorReadersProvider` (`loadErrorKind`, `apiMessage`), et `palette-picker` passer `keepCurrent` à `SwatchPicker`.
- Contoso : déplacer `DevSignInLinks` (importe `api` et `authClient`) de `__root.tsx` vers `project-dev-toolbar.tsx`, et remplacer son décalage codé en dur par `bottomOffset="11rem"` / `desktopBottomOffset="5rem"` ; `highlight` du `Field` pose `data-field-highlight` (et non plus `data-ai-filled`) et le badge IA passe par `badge={<AiBadge />}`.

## Contribuer une amélioration

1. Modifier ou ajouter la source sous `src/` (style du kit : pas de point-virgule, guillemets doubles, pas de commentaire sauf « pourquoi » non évident, lignes vides entre blocs logiques, tokens sémantiques uniquement).
2. Nouvel élément : l'ajouter à `registry.json` (`name`, `type`, `title`, une **description d'une ligne** utile pour choisir l'élément, `files`).
3. `bun run registry:deps` recalcule `registryDependencies` et `dependencies` de chaque élément d'après ses imports (paquets aux versions de `package.json`).
4. Vérifier puis générer :

```bash
bun install
bun run check:types   # tsgo --noEmit
bun run lint          # vp lint + vp fmt --check
bun run test          # bun test src
bun run build         # contrôle des dépendances + shadcn build → public/r
bun run catalog       # régénère CATALOG.md
```

5. Committer `registry.json`, `public/r` et `CATALOG.md` avec la source. Les projets récupèrent la nouvelle version par `bunx shadcn@latest add @rc/<nom> --overwrite` (relire le diff : la copie du projet a pu diverger).

## Écarté et pourquoi

Depuis Fabrikam Motors (`apps/admin/src/components/ui`, `devtools`) :

- `country-select` : dépend de la liste de pays et des drapeaux de `@fabrikam-motors/shared` ; à reprendre avec une liste générique si un deuxième projet en a besoin (`search-select` suffit sinon).
- `toaster` (Base UI Toast) : remplacé par un `Toaster` sonner, la bibliothèque de toasts imposée par `rules/stack.md`.
- Barre de dev : `dev-toolbar-accounts-panel` (impersonation via le plugin Better Auth propre à AW), `dev-toolbar-inbound-panel`, `dev-toolbar-email-form`, `dev-toolbar-whatsapp-form` (domaine conversations et WhatsApp d'AW), bouton « lancer les crons » (jobs d'AW) : à brancher en `extensions` / `environmentActions` par le projet.
- Style de marque d'AW (Khand en capitales, ombres dures, angles droits, rouge) : neutralisé ; un projet le retrouve par ses tokens (`--font-display`, rayons à 0, accent).
- `eyebrow` perd son option `rule` (trait animé propre à la marque) ; `stat-tile`, `back-link`, `section-tabs` ne dépendent plus de TanStack Router (lien passé en `render` ou en enfants).

Depuis Contoso (`apps/admin/src/components/ui`, `devtools`) :

- `floating.ts` et tout composant qui en dépend : couche flottante maison, interdite par `rules/ui.md` ; `combobox` est reconstruit sur Base UI Autocomplete (même comportement : texte libre, suggestions groupées, accents ignorés, correspondance surlignée ; la ligne « Utiliser « … » » disparaît car le texte saisi reste la valeur).
- `badge`, `button`, `card`, `field`, `select`, `sheet`, `skeleton`, `switch`, `tooltip` : tokens de palette (`sand`, `terracotta`…) ; les versions AW, déjà en Base UI, servent de base.
- `character-counter` : repris, statuts et seuils SEO rendus génériques (`limits`, `labels`).
- Panneau Environnement : l'envoi de liens de connexion aux adresses admin devient un `environmentActions` du projet.
- `date-range-picker` : plus de prop `label` (le libellé passe par `Field` ou `aria-label`, `id` devient facultatif), `onChange` devient `onValueChange`, la valeur peut être vide (`EMPTY_DATE_RANGE`, `from` à `""`). `monthStart` et `addMonths` passent dans `@/lib/calendar-days`, `monthDays` est remplacé par `monthWeeks`.

Depuis React Box (`apps/app/src/components/ui`) : seuls `alert-dialog`/`confirm-dialog`, `popover` et `tabs` ont inspiré `confirm-dialog`, `popover`, `tabs` (et `dialog`, `menu`), réécrits en tokens du kit. Le reste (tableaux asynchrones, kanban, PDF, comptabilité, sélecteurs de membres, OCR…) est propre à React Box ou trop lourd pour un registre commun.
