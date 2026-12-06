# Migrer un projet de Biome/Ultracite vers Vite+

Cible : `vite.config.ts` racine de `node_modules/@react-consulting/rc-kit/template`, preset `@react-consulting/rc-kit/vite-plus`.

1. **Dépendances racine** : retirer `@biomejs/biome` et `ultracite` ; ajouter `vite-plus` au catalogue et en devDependency racine, avec `vite` aliasé sur `npm:@voidzero-dev/vite-plus-core@<même version>` dans le catalogue et dans `overrides` (voir le `package.json` du modèle). Ajouter `"prepare": "vp config"`.
2. **Configuration** : supprimer `biome.jsonc` ; créer `vite.config.ts` :

   ```ts
   import { rcFmt, rcLint, staged } from "@react-consulting/rc-kit/vite-plus"
   import { defineConfig } from "vite-plus"

   export default defineConfig({
     staged,
     fmt: rcFmt(),
     lint: rcLint(),
   })
   ```

   Ajouter seulement les exceptions réellement propres au projet (`ignorePatterns`, `overrides`). Les dérogations Biome existantes (`noJsxPropsBind`, `useFilenamingConvention`…) n'ont pas d'équivalent à reprendre.
3. **Scripts** : à la racine, `lint` = `rc check:naming && rc check:deploy-config && vp lint && vp fmt --check`, `lint:fix` = `vp lint --fix && vp fmt`, `format` = `vp fmt`. Retirer les scripts `lint`/`format` Biome des workspaces et la tâche `lint`/`format` de `turbo.json` si plus rien ne l'utilise.
4. **Reformatage** dans un commit à part, sans autre changement : `bun run lint:fix` (retire les points-virgules, réaligne). Ajouter le SHA de ce commit dans `.git-blame-ignore-revs`. Le preset fixe `embeddedLanguageFormatting: "off"` : sans lui, Oxfmt reformate le contenu des gabarits balisés (`html\`…\``, `css\`…\``) et change le HTML produit. Ne jamais passer `rcFmt({ embeddedLanguageFormatting: "auto" })` sur un projet existant.
5. **Hooks** : `bun install` (lance `vp config`), vérifier que `.vite-hooks/pre-commit` lance `vp staged`.
6. **Éditeur** : remplacer l'extension Biome par Oxc dans `.vscode/extensions.json` et `settings.json` (formateur par défaut).
7. Vérifier : `bun run lint`, `bun run check:types`, `bun run test`.
