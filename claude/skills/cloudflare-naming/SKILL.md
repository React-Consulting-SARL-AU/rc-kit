---
name: cloudflare-naming
description: Nommer, créer ou renommer une ressource Cloudflare (Worker, D1, KV, R2, queue, Workflow, AI Gateway, Turnstile, Hyperdrive, Vectorize) ou un binding dans un projet React Consulting, et vérifier un wrangler.jsonc contre la convention <pfx>-<rôle>[-<usage>]-<env>. À utiliser dès qu'on ajoute un binding, un environnement Wrangler, un nouveau client d'un produit mono-tenant, ou qu'on réserve le préfixe d'un nouveau projet.
---

# Nommage Cloudflare

La règle complète est dans `../_rc-kit/rules/cloudflare.md` : lis-la avant de nommer quoi que ce soit. Résumé : `<pfx>-<rôle>[-<usage>]-<env>`, préfixe de 3 caractères réservé, `env` ∈ `local`, `dev`, `staging`, `prod`, bindings en `UPPER_SNAKE_CASE`.

## Ajouter une ressource

1. Lis `prefix` et `account` dans `rc.config.json` à la racine du projet.
2. Compose le nom avec la table de `rules/cloudflare.md` (par exemple un bucket de factures en production : `<pfx>-invoices-prod`, et `<pfx>-invoices-local` en local).
3. Déclare-la **à chaque niveau** de `wrangler.jsonc` : niveau haut (local) et chaque `env.*`. Un environnement n'hérite ni des bindings ni des `vars`.
4. Nomme le binding par usage (`INVOICES`), avec le suffixe imposé pour les limiteurs (`_RATE_LIMITER`), Workflows (`_WORKFLOW`) et queues (`_QUEUE`).
5. Lance `bunx rc check:naming` puis `bunx rc check:deploy-config` et corrige jusqu'au vert.
6. Ne crée pas la ressource distante toi-même : donne à l'utilisateur la commande exacte (`bunx wrangler r2 bucket create <nom>`, `bunx wrangler d1 create <nom>`…) avec le compte (`account_id`) attendu, sauf s'il te demande explicitement de la créer.

## Nouveau projet ou nouveau client

1. Choisis un préfixe de 3 lettres absent de la table « Préfixes de projet » de `../_rc-kit/rules/cloudflare.md` et propose-le à l'utilisateur.
2. Une fois validé, ajoute la ligne dans cette table (c'est la source de vérité, `rc new` et `rc check:naming` la lisent).
3. Pour un client supplémentaire d'un produit mono-tenant : clé d'environnement Wrangler = slug du client, ressources `<pfxClient>-<rôle>-prod`, environnement Infisical `<projet>-<client>` (dans le projet Infisical du projet, pas un projet à part), entrée `infisical.environments.<client>: "<projet>-<client>"` dans `rc.config.json` (sans elle, rc chercherait l'environnement `<client>`).

## Nom existant hors convention

Renomme seulement si c'est sans risque (ressource locale, Worker sans état ni domaine personnalisé à reconfigurer). Sinon, ajoute le nom à `naming.legacy` de `rc.config.json` et signale-le à l'utilisateur ; ne renomme jamais une base D1, un bucket R2 ou un Workflow de production sans son accord explicite (perte de données ou d'historique).
