# Plugin Claude Code `rc`

Plugin Claude Code adossé au paquet npm `@react-consulting/rc-kit`. Il apporte six skills, chargés seulement quand ils servent, et trois agents de travail :

| Skill | Rôle |
|---|---|
| `rc:cloudflare-naming` | nommer et déclarer une ressource Cloudflare selon `rules/cloudflare.md`, choisir un préfixe |
| `rc:components` | chercher dans le catalogue `@rc` avant de créer un composant, l'installer, contribuer en retour |
| `rc:new-project` | générer un nouveau projet depuis le modèle avec `rc new` (invocation manuelle : `/rc:new-project`) |
| `rc:worker-performance` | mesurer et réduire la latence d'une API Elysia + Prisma sur Workers : traces, état de référence des routes, démarrage d'isolate, jointures Prisma, authentification, travail après la réponse |
| `rc:orchestrate` | mener une fonctionnalité en plusieurs lots : Opus cadre, écrit la spec et les briefs, relit ; les agents ci-dessous cherchent, codent et commitent |
| `rc:audit` | lancer `rc audit` et dérouler la mise en conformité, avec les guides de migration (Drizzle → Prisma, Biome → Vite+, interface → Base UI et `@rc`, adoption de la CLI `rc`) |

| Agent | Modèle | Rôle |
|---|---|---|
| `rc:scout` | Haiku | recherche en lecture seule : inventaire, carte d'un domaine, logs |
| `rc:implementer` | Sonnet | implémente un lot décrit par un brief, vérifie à la fin, rapport court |
| `rc:git-shipper` | Sonnet | commit et push dans la convention du dépôt, sans `--force` ni `--no-verify` |

Les règles elles-mêmes ne passent pas par le plugin : chaque CLAUDE.md de projet les importe avec `@node_modules/@react-consulting/rc-kit/rules/index.md`.

## Installation

Une fois par poste :

```bash
claude plugin marketplace add React-Consulting-SARL-AU/rc-kit
claude plugin install rc@rc-kit
```

Pour tester des skills modifiés avant de les pousser : `claude plugin marketplace add <dossier du clone de rc-kit>`.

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
