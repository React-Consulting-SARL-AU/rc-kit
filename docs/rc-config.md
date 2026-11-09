# `rc.config.json`

Un fichier à la racine de chaque projet, lu par la CLI `rc`. Il remplace `op.config.json`. Il ne contient que des noms, jamais une valeur secrète.

```jsonc
{
  "$schema": "./node_modules/@rc/kit/schema/rc.config.schema.json",
  "project": "contoso-immo",
  "kit": ">=0.2.0",
  "prefix": "gio",
  "account": "react-consulting",
  "apps": {
    "admin": { "path": "apps/admin" },
    "web": { "path": "apps/web", "dependsOn": ["admin"] }
  },
  "onePassword": {
    "vault": "DEV - React Consulting",
    "items": {
      "dev": "contoso-immo",
      "production": "contoso-immo-prod"
    }
  },
  "devEnvFiles": [
    { "path": "apps/admin/.dev.vars" },
    { "path": "apps/web/.env", "include": ["PUBLIC_*"] }
  ],
  "naming": {
    "legacy": []
  }
}
```

| Clé | Rôle |
|---|---|
| `project` | slug du projet ; sert aussi de nom par défaut des notes 1Password |
| `kit` | version de rc-kit attendue, en plage semver (`>=0.2.0`) ; `rc` refuse de tourner avec un clone plus ancien et demande un `git pull` dans `_rc-kit` |
| `prefix` | préfixe Cloudflare de 3 caractères, réservé dans `rules/cloudflare.md` |
| `account` | `react-consulting` ou `paperlessia` ; `rc check:naming` vérifie que chaque `wrangler.jsonc` déclare l'`account_id` correspondant |
| `apps.<nom>.path` | dossier du Worker (contient `wrangler.jsonc`) ; le rôle du Worker est le nom de la clé (`admin`, `web`, `api`…) |
| `apps.<nom>.dependsOn` | Workers à déployer avant celui-ci (binding de service) ; `rc deploy all` respecte cet ordre |
| `onePassword.vault` | coffre 1Password |
| `onePassword.items.dev` | note des secrets de développement (`rc op:sync`) |
| `onePassword.items.<env>` | note des secrets du déploiement `<env>` (clé d'environnement Wrangler, `production` par défaut) |
| `devEnvFiles[]` | fichiers écrits par `rc op:sync` ; `include` filtre les clés par motif glob |
| `apps.<nom>.optionalSecrets[]` | secrets facultatifs que `rc secrets:push` envoie à ce Worker quand la note leur donne une valeur (en plus de `secrets.required`) |
| `devEnvFiles[].exclude` | motifs glob des clés à ne pas écrire dans ce fichier |
| `devEnvFiles[].generate` | clés générées sur le poste si elles n'ont pas de valeur (`BETTER_AUTH_SECRET`) |
| `naming.legacy[]` | noms de ressources existants hors convention, tolérés par `rc check:naming` |
| `naming.clients` | préfixe de chaque environnement client d'un produit mono-tenant (`{ "<clé env>": "<pfx>" }`) |

Surcharges par poste : `OP_VAULT`, `OP_ITEM_DEV`, `OP_ITEM_<ENV>` (par exemple `OP_ITEM_PRODUCTION`).
