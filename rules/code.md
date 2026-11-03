## Code

- **Contrat d'abord.** Ce qui traverse une frontière (admin ↔ API, site ↔ API, web ↔ mobile) est typé dans `packages/shared` avant d'être implémenté des deux côtés.
- **Pas de nouveau paquet partagé à la volée** : on en crée un quand deux workspaces partagent réellement un contrat stable.
- **Réutiliser avant de créer** : chercher d'abord une primitive existante dans le projet (`components/ui`, `hooks`, `lib`), puis dans le registre `@rc` (skill `rc-components`), et l'étendre par `variant` ou prop plutôt que la dupliquer.
- Hors de `components/ui`, **un composant React par fichier**, sous-composants privés compris : on les extrait dans des fichiers voisins qui partagent un préfixe de feature.
- **Configuration externalisée** : toute valeur qui varie d'un déploiement à l'autre (URL, nom, expéditeur, seuil, liste d'adresses) vit dans les `vars` Wrangler ou les secrets, jamais en dur.
- Les dépendances s'ajoutent dans le `package.json` du workspace concerné ; seul l'outillage transverse (Turbo, Vite+, `@rc/kit`, TypeScript) vit à la racine.
- **Artefacts générés hors Git**, sauf `routeTree.gen.ts` (le typecheck en a besoin avant tout build) et, si la chaîne de build l'exige, le client Prisma généré accompagné d'un contrôle de fraîcheur.
- Scripts du dépôt en TypeScript exécuté par Bun, sous `scripts/` ; ce que `rc` fait déjà (1Password, déploiement, nommage) ne se réécrit pas localement.
- Lint, types et tests au vert avant de s'arrêter (`bun run lint`, `bun run check:types`, `bun run test`).
