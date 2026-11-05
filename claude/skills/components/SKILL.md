---
name: components
description: Trouver, installer ou contribuer un composant React commun du registre @rc de rc-kit (Base UI, Tailwind 4, tokens sémantiques) — boutons, champs, formulaires en feuille, select et combobox, états vide/erreur/chargement, en-têtes de page, barre d'enregistrement, tuiles de stats, éditeur riche, barre de dev. À utiliser avant de créer un composant d'interface dans un projet React Consulting, ou quand on améliore un composant qui pourrait servir aux autres projets.
---

# Composants communs @rc

Catalogue à jour : `~/Projets/_rc-kit/registry/CATALOG.md` (une ligne par élément : rôle, dépendances). Sources : `~/Projets/_rc-kit/registry/src`. Mode d'installation vérifié : `~/Projets/_rc-kit/registry/README.md`.

## Avant de créer un composant

1. Cherche dans le projet (`src/components/ui`, `src/hooks`, `src/lib`).
2. Lis `CATALOG.md` : si un élément couvre le besoin, installe-le plutôt que d'écrire le tien, puis étends-le par `variant` ou prop.
3. Seulement ensuite, écris un composant local, en Base UI et tokens sémantiques (`rules/ui.md`).

## Installer

Tant que rc-kit n'est pas publié, le registre est servi en local (shadcn refuse les chemins de fichiers et les URL `file://`) :

```bash
bun --cwd ~/Projets/_rc-kit/registry run serve     # http://127.0.0.1:4873/r/{name}.json, en tâche de fond
```

Puis, depuis l'app concernée (le dossier qui contient `components.json`, avec `"registries": { "@rc": "http://localhost:4873/r/{name}.json" }` et l'alias `@/*` → `./src/*`) :

```bash
bunx shadcn@latest add @rc/theme @rc/utils          # une fois par app
bunx shadcn@latest add @rc/select @rc/form-sheet
```

Le composant est copié dans le projet, ses dépendances npm et ses dépendances de registre suivent. Attention aux fichiers existants de même nom : shadcn demande avant d'écraser (ne passe `--overwrite` qu'après avoir comparé). Ensuite :
- vérifie que le thème du projet définit tous les tokens utilisés (`registry/src/styles/theme.css` fait foi) ;
- `bun run lint` et `bun run check:types`.

## Contribuer en retour

Une amélioration générique faite dans un projet (nouvelle variante, correction d'accessibilité, nouveau composant utile ailleurs) remonte dans `~/Projets/_rc-kit/registry/src` : tokens sémantiques uniquement, aucune logique métier, entrée dans `registry.json` avec une description d'une ligne, puis `bun --cwd=~/Projets/_rc-kit/registry run build` et `run catalog`. Signale à l'utilisateur les projets qui gagneraient à réinstaller l'élément.
