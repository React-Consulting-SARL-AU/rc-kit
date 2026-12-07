---
name: orchestrate
description: Mener une grosse fonctionnalité en orchestrateur — cadrage, spec en fichier, découpage en lots, délégation aux agents `rc:scout` (Haiku) et `rc:implementer` (Sonnet), relecture, vérification, commit. À charger AVANT de lancer un sous-agent d'implémentation, et dès qu'une demande touche plusieurs couches (API + web + mobile, schéma + routes + UI), se découpe en plusieurs lots, ou dépasse une heure de travail. Pas pour une correction ponctuelle de quelques fichiers.
---

# Orchestrer une grosse fonctionnalité

Toi (Opus) tu cadres, tu découpes, tu écris les briefs, tu relis et tu décides. Les agents de travail font la recherche et le code. Ce qui coûte, ce n'est pas le code écrit : c'est le **nombre de tours × la taille du contexte relu à chaque tour**. Tout ce qui suit vise à réduire l'un ou l'autre.

## Routage des modèles

| Travail | Agent | Modèle |
|---|---|---|
| Inventaire de fichiers, recherche de code, lecture de logs, carte d'un domaine | `rc:scout` | Haiku |
| Implémentation d'un lot au contrat clair, tests, UI calquée sur un écran existant, docs, parité mobile, i18n | `rc:implementer` | Sonnet |
| Commit / push | `rc:git-shipper` | Sonnet |
| Conception, contrat entre lots, sécurité, concurrence, bug qu'un Sonnet n'a pas résolu en une tentative, relecture finale | toi, ou `rc:implementer` avec `model: "opus"` | Opus |

Passe `subagent_type` ; ne force `model` que pour monter d'un cran un lot délicat.

## 1. Cadrage (fil principal, court)

- Pose les questions produit qui bloquent **en une fois**, puis plus du tout.
- Fixe dès maintenant la **politique git** (commits par lot ? push ? rien ?) et écris-la dans chaque brief. Sans consigne explicite : aucun commit, aucun push.
- Lance 1 à 3 `rc:scout` en parallèle, chacun avec une question fermée (« liste les routes de liste paginées et leur fichier », pas « explore l'API »). Leur rapport tient en 40 lignes.

## 2. Un fichier de contexte partagé

Écris `context.md` dans un dossier du chantier hors git (le scratchpad de la session s'il existe), ou fais-le écrire par un `rc:scout` :

- carte des fichiers concernés, avec chemin et rôle en une ligne ;
- conventions à suivre (skills du dépôt à charger, nommage, i18n, permissions) ;
- commandes de vérification ciblées (test d'un fichier, typecheck d'un workspace) ;
- pièges connus (mémoire, CLAUDE.md).

Chaque brief pointe vers ce fichier. Aucun lot ne réexplore le dépôt de zéro.

## 3. Spec en fichier, pas en conversation

La spec vit dans le dépôt (`docs/features/<x>.md` ou l'équivalent du projet). On la valide avec l'utilisateur, on l'édite en place, on ne la recopie pas dans le fil. Les briefs la citent par chemin et section.

## 4. Contrat d'abord, puis parallèle

- **Lot 0 = contrat** : schéma de base, types partagés, signatures, codes d'erreur, clés i18n. Petit, fait par toi ou un `rc:implementer`, relu avant la suite.
- Ensuite tous les lots qui ne dépendent que du contrat partent **ensemble**, en arrière-plan, sur des fichiers disjoints.
- Deux lots qui touchent les mêmes fichiers ne tournent jamais en même temps.

## 5. Le brief d'un lot

Un brief autoportant, ~30 lignes :

```
But : <une phrase>
Lis d'abord : <context.md>, <spec §…>, skills <…>
Fichiers à créer/modifier : <liste>
Ne touche pas : <liste>
Contrat à respecter : <types / routes / clés>
Fini quand : <critères vérifiables>
Vérifie avec : <commandes ciblées, une fois à la fin>
Git : <aucun commit | commit local sans push>
Budget : ~60 tours. Bloqué ou hors périmètre → arrête-toi et rapporte.
Rapport : ≤ 15 lignes — fichiers touchés, ce qui est vérifié, ce qui ne l'est pas, questions.
```

## 6. Relire sans gonfler son contexte

- Ne demande pas les diffs dans le rapport. Regarde `git diff --stat`, puis lis seulement les fichiers à risque.
- Un défaut trouvé → `SendMessage` à l'agent qui a le contexte, pas un nouvel agent.
- Quand ton propre contexte dépasse ~150 k tokens : écris l'état dans `context.md` (fait, reste, décisions) et propose une nouvelle session.

## 7. Fin de chantier

Un seul `rc:implementer` de vérification : lint, typecheck et tests des workspaces touchés, corrections mineures comprises. Puis `rc:git-shipper` si l'utilisateur a demandé un commit. Annonce à l'utilisateur ce qui est vérifié, ce qui ne l'est pas, et ce qui reste à faire (migrations de production, secrets…).
