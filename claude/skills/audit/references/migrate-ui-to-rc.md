# Aligner l'interface sur Base UI, les tokens sémantiques et le registre @rc

Règle : `node_modules/@react-consulting/rc-kit/rules/ui.md`. Catalogue : `node_modules/@react-consulting/rc-kit/registry/CATALOG.md`. Installation : skill `rc:components`.

## 1. Thème

1. Partir de `node_modules/@react-consulting/rc-kit/registry/src/styles/theme.css` : chaque token du contrat existe dans le `@theme` du projet.
2. Relier les tokens à la palette de la marque, sans toucher aux composants dans un premier temps. Exemple pour une palette sable/terracotta :

   ```css
   @theme {
     --color-paper: var(--color-sand-50);
     --color-surface: #ffffff;
     --color-ink: #1d1916;
     --color-ink-2: #5c524a;
     --color-line: var(--color-sand-200);
     --color-accent: var(--color-terracotta);
     --color-accent-deep: var(--color-terracotta-deep);
     --color-accent-soft: var(--color-rose);
     --color-accent-ink: #ffffff;
     --color-danger: #b42318;
   }
   ```

3. Vérifier les contrastes (texte `ink-3` sur `paper` ≥ 4,5:1).

## 2. Composants du back office

1. Ajouter `components.json` dans l'app (aliases `@/components`, `@/lib/utils`, `@/components/ui`, `@/hooks`, registre `@rc`) et déplacer `cn` dans `@/lib/utils`.
2. Pour chaque composant de `components/ui` qui a un équivalent dans le catalogue : installer la version du registre, comparer, reporter dans la version du registre ce que le projet faisait de mieux (puis le remonter dans rc-kit), supprimer l'ancien.
3. Supprimer toute couche flottante maison (`floating.ts`, positionnement manuel) au profit de Base UI (`Select`, `Combobox`, `Popover`, `Tooltip`, `Dialog`).
4. Remplacer les classes de palette dans les composants (`grep -rnE "(sand|terracotta|clay|rose|palm|night)-|text-(red|green|amber)-|bg-white"`) par les tokens sémantiques ; les destructions et erreurs passent sur `danger`, plus sur `accent`.
5. Barre de dev : remplacer `components/devtools` par le bloc `@rc/dev-toolbar` (et, côté API, l'élément serveur du registre s'il couvre les mêmes routes `/api/dev/*`), en gardant les panneaux propres au projet comme extensions.

## 3. Site public (Astro)

Les composants Astro de marketing peuvent utiliser les couleurs de marque déclarées dans le thème (`sand-*`, `terracotta`…), jamais des valeurs arbitraires. Les éléments partagés avec l'admin (boutons, champs de formulaire) utilisent les tokens sémantiques.

## 4. Vérifier

`bun run lint`, `bun run check:types`, `bun run build`, puis revue visuelle de chaque écran du back office (clair, mobile, états vide/erreur/chargement, focus clavier).
