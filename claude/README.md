# Plugin Claude Code `rc`

Plugin interne React Consulting, adossé au clone `_rc-kit` posé à côté des projets. Il apporte cinq skills, chargés seulement quand ils servent :

| Skill | Rôle |
|---|---|
| `rc:cloudflare-naming` | nommer et déclarer une ressource Cloudflare selon `rules/cloudflare.md`, réserver un préfixe |
| `rc:components` | chercher dans le catalogue `@rc` avant de créer un composant, l'installer, contribuer en retour |
| `rc:new-project` | générer un nouveau projet depuis le modèle avec `rc new` (invocation manuelle : `/rc:new-project`) |
| `rc:worker-performance` | mesurer et réduire la latence d'une API Elysia + Prisma sur Workers : traces, état de référence des routes, démarrage d'isolate, jointures Prisma, authentification, travail après la réponse |
| `rc:audit` | lancer `rc audit` et dérouler la mise en conformité, avec les guides de migration (Drizzle → Prisma, Biome → Vite+, interface → Base UI et `@rc`, adoption de la CLI `rc`) |

Les règles elles-mêmes ne passent pas par le plugin : chaque CLAUDE.md de projet les importe avec `@../_rc-kit/rules/index.md`.

## Installation

Une fois par poste :

```bash
claude plugin marketplace add React-Consulting-SARL-AU/rc-kit
claude plugin install rc@rc-kit
```

Pour tester des skills modifiés avant de les pousser : `claude plugin marketplace add ./_rc-kit` depuis le dossier qui contient les projets.

Dans un projet, pour que le plugin soit proposé à toute personne qui l'ouvre, ajouter à `.claude/settings.json` :

```json
{
  "extraKnownMarketplaces": {
    "rc-kit": {
      "source": { "source": "github", "repo": "React-Consulting-SARL-AU/rc-kit" }
    }
  },
  "enabledPlugins": { "rc@rc-kit": true }
}
```

## Mettre à jour

Après une modification des skills : augmenter `version` dans `.claude-plugin/plugin.json` et dans `../.claude-plugin/marketplace.json`, puis `claude plugin marketplace update rc-kit`.
