## Interface

- Primitives interactives (menu, select, combobox, dialog, sheet, popover, tooltip, switch, checkbox, tabs) : **Base UI** (`@base-ui/react`), jamais une implémentation flottante maison ni Radix.
- Styles : Tailwind CSS 4 ; `cn()` importé de `@/lib/utils` ; icônes `lucide-react` ; toasts `sonner`.
- **Tokens sémantiques uniquement** dans les composants : jamais une couleur de palette (`sand-200`, `terracotta`, `red-700`) ni une valeur arbitraire de couleur ou de rayon. Chaque projet relie ces tokens à sa palette dans son thème CSS (`@theme`), à partir de `registry/src/styles/theme.css` de rc-kit :

| Token | Rôle |
|---|---|
| `paper` | fond de page |
| `surface` | cartes, champs, feuilles |
| `ink`, `ink-2`, `ink-3` | texte principal, secondaire, tertiaire (placeholders compris, pour le contraste AA) |
| `ink-4` | gris décoratif (icônes, filets), jamais pour du texte ni pour un placeholder |
| `line`, `line-strong` | bordures légères et appuyées |
| `accent`, `accent-deep`, `accent-soft`, `accent-ink` | couleur de marque, survol, fond teinté, texte posé sur l'accent |
| `danger`, `danger-soft` | destructif et erreurs |
| `success`, `success-soft`, `warn`, `warn-soft` | états |
| `night`, `night-2`, `night-line`, `chalk`, `chalk-2` | surfaces sombres (barre de dev, panneaux sombres) et texte posé dessus |
| `font-sans`, `font-display` | texte courant et titres |
| `radius-sm`, `radius-md`, `radius-lg` | rayons (0 pour une marque à angles droits) |

- Exception pour le site public : les composants de marketing (Astro) peuvent employer les couleurs de marque déclarées dans le thème (`sand-*`, `terracotta`…), jamais une valeur arbitraire. Ce qui est partagé avec l'admin (boutons, champs) reste en tokens sémantiques.
- Composants communs : registre shadcn `@rc` de rc-kit (`bunx shadcn@latest add @rc/<item>`, registre servi en local par `bun --cwd ~/Projets/_rc-kit/registry run serve` tant que rc-kit n'est pas publié). Les textes des composants passent par `UiLabelsProvider` (`@rc/ui-labels`) pour suivre l'i18n du projet. Le composant est copié dans le projet, qui le possède ensuite ; une amélioration utile à tous remonte dans rc-kit. Procédure et catalogue : skill `rc-components`.
- Accessibilité : chaque contrôle a un nom accessible, les erreurs de champ sont reliées par `aria-describedby`, rien ne repose sur la couleur seule.
