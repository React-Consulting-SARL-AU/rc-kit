## Secrets

- Jamais un secret dans le dépôt, jamais une valeur de production sur un poste.
- Source unique : 1Password, coffre « DEV - React Consulting ». Une note sécurisée par environnement, un champ par clé : `<projet>` pour le dev, `<projet>-prod` pour la production (`<projet>-<env>` pour un autre déploiement). Les noms vivent dans `onePassword` de `rc.config.json`, jamais les valeurs.
- `rc op:sync` (lancé par `bun run dev`) écrit les secrets de dev dans les fichiers déclarés par `devEnvFiles` (`apps/admin/.dev.vars`, `apps/web/.env` limité aux clés `PUBLIC_*`…). Sans 1Password, il ne bloque pas le démarrage : les fichiers déjà présents restent tels quels.
- `rc secrets:push <app|all> [env]` pousse les secrets d'un déploiement sur son Worker (`--dry-run` pour vérifier) : chaque Worker reçoit les clés de son `secrets.required` et celles de `apps.<app>.optionalSecrets` qui ont une valeur, rien d'autre. `rc secrets:check` compare `secrets.required` aux secrets présents. Les gabarits `.env.1password*.tpl` ne servent plus : la note fait foi.
- Une nouvelle variable = l'exemple (`.dev.vars.example` ou `.env.example`) + le champ sur la note 1Password concernée + `secrets.required` si la production en a besoin + la déclaration dans les `vars` de chaque niveau Wrangler si elle n'est pas secrète.
- En local, utiliser les clés de test officielles (Turnstile de test Cloudflare, modes test des fournisseurs).
