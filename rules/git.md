## Git

- Ne commit et ne pousse que sur demande explicite. Tester en local ou en production est un choix de test, pas un ordre de committer.
- Jamais `--force` ni `--no-verify` sauf demande explicite.
- Message de commit dans la convention du dépôt ; avant un commit, `bun run lint:fix`.
- Dépôts : l'organisation GitHub suit l'entité du projet (`React-Consulting-SARL-AU` pour React Consulting SARL AU, `paperlessia-sarl` pour Paperlessia SARL, voir `cloudflare.md`). Ne pas pousser un dépôt d'une entité vers l'organisation de l'autre.

## CI

Un seul workflow, `.github/workflows/ci.yml`, copié du modèle (`template/.github/workflows/ci.yml`) sans divergence (la compatibilité macOS, Linux et Windows du modèle est vérifiée par la CI de rc-kit) : un job `Quality` qui clone rc-kit à côté du projet (secret `RC_KIT_TOKEN`, lecture seule sur `React-Consulting-SARL-AU/rc-kit`), installe, génère le client Prisma, puis `bun run lint`, `bun run check:types`, `bun run test`. Pas de build ni de déploiement : Workers Builds s'en charge (voir `cloudflare.md`). Ce qui est propre à un projet passe par ses scripts `lint`, `check:types` et `test`, pas par le workflow.
