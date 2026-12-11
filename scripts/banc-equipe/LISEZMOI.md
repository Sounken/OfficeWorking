# Banc de l'équipe

Mesure le fonctionnement de l'équipe d'agents, pas un réglage isolé : chaque tâche est une
demande envoyée au chef d'équipe par l'application elle-même (missions, sous-agents, canal
compris), sur une copie jetable du projet et un dossier de données d'essai. Les tâches qui
partent d'un petit projet à elles (départ, solution, consigne, tests cachés) ont leur matériel
dans `taches/` ; `tests-du-dossier.mjs` y lance les tests cachés.

À quoi il sert : avant de garder un changement de consignes ou de mécanique, le comparer à la
référence sur les mêmes tâches. Critère principal : le coût par tâche réussie.

## Les tâches

`taches.mjs` : dix tâches. Les cinq premières, dont quatre demandes réelles du 08/12/2026
rejouées au commit d'avant, sont la référence ; les cinq suivantes (10/12/2026) sont plus
difficiles, pour départager les modèles. Le critère de réussite de chacune est écrit avant la mesure :

| Tâche | Ce qui la juge |
|---|---|
| `question-compactage` | la réponse du chef cite le seuil de 300 000 jetons et la fenêtre d'un million ; rien n'a changé dans la copie |
| `un-agents` | types et tests verts ; l'accueil de l'application construite n'écrit plus « 1 agents » |
| `corriger-defauts` | les 25 tests cachés du banc des réglages |
| `renommer-fil` | types et tests verts ; `fils.renommer` renomme un fil dans l'application construite |
| `purge-et-classement` | types et tests verts ; test caché de la règle de purge ; `classerPoint` et `declasserPoint` dans l'application construite |
| `envoyer-maintenant` | types et tests verts ; tests cachés de l'entrée du tour et du branchement ; « Envoyer maintenant » dans l'application construite |
| `garde-fous-secrets` | types et tests verts ; tests cachés des garde-fous (secrets, bases protégées) et de leur accès réel |
| `missions-fichiers-boucle` | types et tests verts ; cinq tests cachés (fichiers touchés, annonce, boucle, point du jour, branchement) ; sonde dans l'application construite |
| `dix-demandes` | les 48 tests cachés du dossier autonome : dix demandes indépendantes en un message, pour mesurer le goulot d'un seul fil |
| `interface-trois-styles` | les 46 contrôles du dossier autonome ; captures des trois styles à 1440 et 390 px, à juger de ses yeux |

L'interface produite n'est pas jugée automatiquement : l'écart laissé par l'équipe est gardé
dans `out-banc/ecarts/<variante>-p<passe>-<tâche>.patch`, pour une relecture à l'aveugle.

## Lancer

Depuis PowerShell, à la racine du dépôt.

```
node scripts/banc-equipe/verifier-taches.mjs          # les juges échouent au départ, passent au commit réel (aucun appel à Claude)
node scripts/banc-equipe/construire.mjs reference     # l'application telle qu'elle est dans le dépôt devient la variante « reference »
node scripts/banc-equipe/lancer.mjs --variante reference --passe 1
node scripts/banc-equipe/bilan.mjs
```

Mesurer un changement : l'appliquer seul dans le dépôt, `construire.mjs <variante>`, puis
`lancer.mjs --variante <variante> --passe 1`. D'abord deux passes de la référence : un écart
plus petit que la variation d'une passe à l'autre ne prouve rien.

Options de `lancer.mjs` : `--taches a,b`, `--paralleles 2`, `--minutes-max 35` (au-delà, la
tâche est interrompue et notée « plafonnée »), `--agent lea` (la demande va droit à cet agent
au lieu du chef : mesure ce que coûte le passage par le chef). Une reprise saute ce qui est
déjà mesuré.

`bilan.mjs --reference <variante>` compare à une autre variante que `reference`. Il donne
aussi l'écart entre deux passes complètes d'une même variante (le bruit) et, par tâche, les
jetons lus et écrits en cache.

Les essais à mener et leur ordre sont dans `docs/banc-equipe/essais.md`.

## Comparer ce qui est comparable

- **Un poste, une référence.** Le contexte de départ d'une séance dépend du poste (règles,
  skills, hooks de Claude Code) : une variante mesurée sur un poste ne se compare pas à une
  référence mesurée sur un autre. Sur un nouveau poste, refaire la référence sous un autre nom
  (`ref-travail`, par exemple) et la donner à `bilan.mjs --reference`.
- **Les passes d'avant le 09/12/2026 à 22 h 26** clonaient le dépôt avec les fins de ligne du
  poste (`core.autocrlf`) ; depuis, le clone se fait avec `core.autocrlf=false`. Les fichiers
  que lisent les agents n'ont plus les mêmes fins de ligne : les anciennes passes ne se
  comparent plus exactement aux nouvelles.
- **Le dépôt d'après la délégation au cas par cas** (09/12 au soir) n'est plus celui des
  passes `reference` 1 et 2 : même raison.

## Ce que le banc consomme et ce qu'il protège

- Chaque tâche lance de vrais tours d'agents : elle consomme l'abonnement. Une passe complète
  coûte de l'ordre de 5 à 15 $ au tarif de l'API. Le banc s'arrête quand la fenêtre de 5 heures
  dépasse 85 %, ou dès qu'un tour finit en erreur. Refusé si `ANTHROPIC_API_KEY` est définie.
- Les agents travaillent dans un clone sans dépôt distant, avec sa propre copie de
  `node_modules` : rien ne peut partir sur GitHub ni toucher au vrai dépôt. `local.env`, qui
  porte le jeton de publication, n'est pas dans le clone.
- Les données d'essai sont dans le dossier temporaire (`banc-equipe/`), jamais dans les vraies.
- Un questionnaire du chef reçoit les options qu'il recommande ; un accord demandé est accordé.

## Ce qu'il relève

`docs/banc-equipe/resultats.json`, une entrée par variante, passe et tâche : réussite et détail
des juges, coût au tarif de l'API (par agent et par modèle), durée, missions, sous-agents
(appels de l'outil `Agent`), tours du chef, questionnaires, contexte le plus grand, part de la
fenêtre de 5 heures, destinataire de la demande, détail des jetons (`detailJetons`,
`detailParAgent` : entrée, sortie, lus en cache, écrits en cache ; absent des passes mesurées
avant que l'application ne le garde). Les compactages ne sont pas comptés : l'application ne
les enregistre pas.
