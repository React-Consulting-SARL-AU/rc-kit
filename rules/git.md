## Git

- Commit et push sont permis quand la tâche les rend nécessaires, sans demande à chaque fois ; ne jamais committer ce qui n'a pas été modifié pour la tâche (changements en cours d'un autre travail). Tester en local ou en production ne vaut pas ordre de committer.
- Jamais `--force` ni `--no-verify` sauf demande explicite.
- Message de commit dans la convention du dépôt ; avant un commit, `bun run lint:fix`.
- Dépôts : l'organisation GitHub suit l'entité du projet (voir `cloudflare.md`) ; ne pas pousser le dépôt d'une entité vers l'organisation d'une autre.

## CI

Un seul workflow, `.github/workflows/ci.yml`, copié du modèle (`template/.github/workflows/ci.yml`) sans divergence (la compatibilité macOS, Linux et Windows du modèle est vérifiée par la CI du kit) : un job `Quality` qui installe les dépendances (le kit vient du registre npm, sans jeton ni clone), génère le client Prisma, puis `bun run lint`, `bun run check:types`, `bun run test`. Pas de build ni de déploiement : Workers Builds s'en charge (voir `cloudflare.md`). Ce qui est propre à un projet passe par ses scripts `lint`, `check:types` et `test`, pas par le workflow.
