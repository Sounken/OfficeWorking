# Audit de la mécanique des agents (`/claude-api harness-audit`) — 09/12/2026

## Hypothèses

- **Racine** : `c:\Users\Damien\Downloads\dev\OfficeWorking`. Historique Git utilisé (mêmes vérifications que l'audit des consignes).
- **Harnais audité** : l'application pilote Claude Code par le Claude Agent SDK (`src/main/seance/seance.ts`). La boucle d'agent elle-même est celle de Claude Code. L'audit porte sur ce que l'application règle autour d'elle :
  - les outils, les profils et les accords ;
  - les missions et les salons ;
  - le compactage ;
  - les consignes injectées.
- **Modèles cibles** : Claude Opus 5.5 (alias `opus`) et Claude Sonnet 5.5 (alias `sonnet`). La résolution des alias n'a pas été vérifiée.
- **Journaux et transcriptions** : aucun dans le dépôt. Les fils et l'usage sont stockés dans le dossier de données de l'application, hors du projet : ils n'ont pas été lus. L'audit part donc du code.
- Les fichiers `.env`, d'identifiants et de clés, les réglages des agents de code et les entrées des serveurs MCP n'ont pas été audités. Toute correspondance trouvée dans ces fichiers a été écartée : un réglage ou un identifiant de modèle qui ne se trouverait que là reste à vérifier.

## Synthèse

1. **La règle de délégation n'atteint pas les agents en mission.** Chaque agent qui travaille a l'outil `Agent` de Claude Code (`outils-integres.ts`), donc peut lancer ses propres sous-agents. Or aucune de leurs consignes ne dit quand cela vaut le coût. Sur Opus 5.5, qui délègue volontiers, une mission peut donc en lancer d'autres : chef, puis mission, puis sous-agents, chacun relisant le projet.
2. **L'équipe est un routage vers des spécialistes.** Le chef choisit un collègue, qui repart sans mémoire et rend un résumé. La documentation actuelle recommande plutôt une boucle unique qui charge le savoir-faire du métier par skill, en ne gardant un sous-agent que pour le travail en parallèle ou des droits plus étroits.
3. **Les valeurs réglées (effort, compactage à 300 000 jetons, limites de tours) n'ont pas de mesure enregistrée** sur les modèles actuels. L'application compte déjà la dépense par agent et par modèle : c'est la base pour les mesurer.

Constats par groupe :

| Groupe | Constats |
|---|---|
| H1 — Garde-fous devenus inutiles | 2 |
| H2 — Réglages par modèle | 1 |
| H3 — Mécanismes qui cassent | 3 |
| H4 — Problèmes indépendants du modèle | 1 |

**Composants inventoriés** :
- **Profils de séance** : travail, discussion, modération (`seance.ts:273-303`) ;
- **Outils intégrés** : Read, Grep, Glob, Edit, Write, Bash, Agent, WebSearch, WebFetch, Skill (`outils-integres.ts`) ;
- **Serveurs MCP de l'application** : canal, bases, équipe et missions, modération, composition ;
- **Accords** : hook `PreToolUse` et `canUseTool` (`accords/`) ;
- **Compactage** : `CLAUDE_CODE_AUTO_COMPACT_WINDOW = 300000` (`contexte.ts:25-37`) ;
- **Reprise de séance** : `resume` (`seance.ts:265`) ;
- **Effort et modèle par fiche** ;
- **Skills** : toutes pour le chef, celles de la fiche pour les autres (`seance.ts:257-260`) ;
- **Limites** : `maxTurns` en modération ; budget de tours des salons, 30 au plus (`reglages/bornes.ts:5`).

## Constats

### Confiance haute

**H-1 — Délégation sans règle dans la boucle des agents en mission** (tag : sous-agents mal calibrés)
- **Où** : `src/main/seance/outils-integres.ts` (outil `Agent` donné aux agents qui travaillent) et `src/main/seance/consignes.ts:33-41` (règles communes, sans rien sur la délégation).
- **Hypothèse encodée** : aucune. Le cas n'a pas été prévu.
- **Réglé pour** : inconnu ; la règle de délégation n'existe que dans la fiche du chef.
- **Pourquoi** : la section Opus 5 et 5.5 de la documentation de migration dit que ces modèles délèguent volontiers, et qu'il faut une règle de « quand déléguer » et un plafond. Une règle écrite dans le prompt du chef n'atteint pas la boucle d'un collègue en mission.
- **Action** : `add`, le bloc de délégation dans les règles communes (diff ci-dessous), puis `measure` : nombre de sous-agents lancés par mission.

### Confiance moyenne

**H-2 — Spécialistes choisis par un chef qui route** (tag : sous-agents mal calibrés)
- **Où** : `src/main/equipe/outils-equipe.ts:353` (`confier_mission`) et les fiches `equipe/*.md`.
- **Hypothèse encodée** : un modèle ne peut pas tenir la procédure de chaque métier, donc chacun a son agent.
- **Réglé pour** : la conception du 04/12/2026 ; aucune mesure enregistrée.
- **Pourquoi** :
  - chaque collègue démarre à froid et relit ce que le chef savait déjà ;
  - il rend un résumé qui perd du détail ;
  - il ajoute une boucle complète (coût et attente).
  Les skills chargent la procédure d'un métier seulement quand la tâche en a besoin.
- **Action** : `rewrite` vers une boucle unique, un spécialiste à la fois, en commençant par le plus utilisé (probablement Jim ou Léa) :
  - sa fiche devient une skill ;
  - le chef, ou l'agent du fil, la charge quand il en a besoin.
  Sont **gardés** :
  - Oscar, pour ses droits plus étroits (lecture seule garantie par l'outillage) ;
  - Ryan et Dwight, pour le contrôle de sécurité (liste de ce qu'on garde, point 2) ;
  - un sous-agent pour du travail réellement parallèle.
  Pas de diff : c'est une évolution d'architecture, à mesurer spécialiste par spécialiste (voir la synthèse). Décision de Damien.

**H-3 — Prompt système recomposé dans une séance reprise**
- **Où** : `src/main/seance/seance.ts:232-240` et `:265-271`.
- **Hypothèse encodée** : recomposer les consignes à chaque tour est sans effet.
- **Réglé pour** : décision du 08/12 (« un changement de mode vaut dès la séance suivante »).
- **Pourquoi** : un changement de mode d'accord ou d'équipe réécrit le prompt système d'une conversation reprise (`resume`). Le cache est perdu, et sur Opus et Sonnet 5.5 la réflexion conservée peut ne plus être valide. L'impact reste limité, puisque Claude Code régénère déjà une partie de son prompt à chaque lancement.
- **Action** : `flag`. Pour trouver et mesurer ces réécritures : `/claude-api preserved-thinking-migration` (non lancé ici).

**H-4 — Effort par agent sans mesure sur les modèles actuels**
- **Où** : clé `effort` des fiches (`high` partout sauf Kelly, `medium`).
- **Réglé pour** : décisions des 07 et 08/12, d'après `docs/comparatif-agents.html`. Ce n'est pas une mesure sur des missions réelles.
- **Action** : `measure`. Faire un balayage d'effort (`medium`, `high`) par agent, avec pour critère le coût par mission réussie. Point de départ : Opus 5.5 a `medium` comme effort par défaut.

**H-5 — Compactage à 300 000 jetons sans mesure**
- **Où** : `src/main/seance/contexte.ts:25` et `:37`.
- **Pourquoi** : la valeur est au-dessus du seuil par défaut de l'API (150 000). Ce n'est pas un seuil trop bas, mais rien ne dit combien de compactages se produisent par tâche, ni quelle part du contexte la partie fixe occupe. Cette partie fixe comprend notamment les skills du chef, environ 10 000 jetons par séance neuve selon le commentaire de `seance.ts:257`.
- **Action** : `measure` : compactages par tâche et part de la partie fixe.

**H-6 — Toutes les skills du poste chargées pour le chef**
- **Où** : `src/main/seance/seance.ts:257-260`.
- **Pourquoi** : plus de cinquante descriptions de skills, environ 10 000 jetons, renvoyées à chaque séance neuve du chef, même quand il n'en utilise aucune.
- **Action** : `flag` et `measure`. Le choix est assumé dans le code (le chef relit et publie selon les règles du poste). À peser contre l'idée d'un chef qui charge les skills des métiers (H-2).

### Basse

**H-7 — Limites de tours (modération, salons) non mesurées**
- **Où** : `reglages/bornes.ts:5` (`BUDGET_TOURS_MAX = 30`) et `ETAPES_MAX_MODERATION`.
- **Action** : `measure`. Mesurer les tours réellement utilisés par salon, et noter un salon interrompu par la limite comme « plafonné », ni réussi ni raté.

## Diff proposé (non appliqué)

### H-1 — `src/main/seance/consignes.ts`, dans `reglesDeTravail`, avant la ligne « Compte rendu »

Ce changement est **comportemental** : à mesurer seul. Il ajoute environ 150 jetons au prompt de chaque séance de travail.

```diff
 - Notes de suivi (Obsidian, coffre, fichier de documentation) : seulement pour un gros besoin ou un gros changement, jamais pour une petite tâche.
+- Sous-agents (outil `Agent`) : chacun repart de zéro, relit et te rend un compte rendu que tu relis. N'en lance un que pour un travail important et indépendant (une recherche large sur beaucoup de fichiers, des pistes sans lien à mener en parallèle). Ce que tu finis toi-même en quelques actions, ou une vérification de ton propre travail, se fait dans ton tour. Un seul sous-agent pour un petit travail, avec tout le contexte du premier coup ; tu ne refais pas ce qu'il a fait.
 - Compte rendu : …
```

## Vérifier

Le plan de mesure est dans `docs/audits/2026-12-09-synthese.md`.
