# Essais à mener au banc

Écrit le 09/12/2026 pour la reprise du 10/12 sur le poste de travail. À lire avec
`scripts/banc-equipe/LISEZMOI.md` (le banc) et `docs/audits/2026-12-09-articles-claude-dev.md`
(pourquoi ces essais). Tout se lance depuis PowerShell, à la racine du dépôt.

## 1. Après le `git pull`

```
npm ci
Remove-Item .eslintcache -ErrorAction SilentlyContinue
npm run typecheck
npm test
npm run lint
node scripts/banc-equipe/verifier-taches.mjs
```

- `verifier-taches.mjs` n'appelle pas Claude : il prouve que les juges échouent au départ et
  passent au commit réel. S'il échoue sur ce poste, le banc n'y est pas fiable : s'arrêter là
  et chercher pourquoi.
- Attendu le 09/12 sur l'autre poste : types sans erreur, 1 011 tests réussis et 4 ignorés,
  lint sans erreur (une centaine d'avertissements de mise en forme, plus aucun sur les fins
  de ligne).
- Lancer l'application (`npm run dev`) et, page Équipe, accepter la nouvelle fiche du chef si
  elle est proposée : sans cela, le chef installé garde l'ancien mandat.

## 2. Voir en vrai ce qui n'a été vérifié qu'en partie

« Envoyer maintenant » (message remis à l'agent pendant son tour) et l'arrêt d'un fil sont
vérifiés sur un vrai tour, mais pas ces cas. À faire à la main dans l'application, sur un
projet d'essai :

| À essayer | Ce qu'on doit voir |
|---|---|
| Donner un travail long au chef, puis écrire un second message et l'envoyer par Ctrl+Entrée | l'agent le lit avant la fin de son tour et en tient compte |
| Même chose avec une pièce jointe | la pièce arrive avec le message |
| Arrêter un fil dont le chef a confié une mission | le tour du chef et la mission s'arrêtent |
| Arrêter, puis écrire « reprends » plus tard | le fil reprend où il en était |
| « Envoyer maintenant » pendant que l'agent attend la réponse à un questionnaire | le message n'est pas perdu |

Un défaut constaté va dans `docs/reste-a-faire.md`, avec ce qui a été fait et vu.

## 3. La référence de ce poste

Une variante ne se compare qu'à une référence mesurée sur le même poste : le contexte de départ
d'une séance dépend des règles, skills et hooks de Claude Code du poste.

```
node scripts/banc-equipe/construire.mjs ref-travail
node scripts/banc-equipe/lancer.mjs --variante ref-travail --passe 1
node scripts/banc-equipe/lancer.mjs --variante ref-travail --passe 2
node scripts/banc-equipe/bilan.mjs --reference ref-travail
```

- Une passe : environ 5 $ au tarif de l'API, 15 à 20 min, une part de la fenêtre de 5 heures.
  Le banc s'arrête seul à 85 % de la fenêtre. Refusé si `ANTHROPIC_API_KEY` est définie.
- Lire dans le bilan « Bruit : écart entre passes complètes » : c'est le plus petit écart
  qu'une variante doit dépasser. Le 09/12, sur l'autre poste : 16 % sur le total, jusqu'à 24 %
  sur une tâche.
- Lire « Jetons par tâche » : la part lue en cache et les jetons écrits en cache. Une tâche
  courte qui écrit beaucoup en cache paie surtout son contexte de départ, pas son travail.
- Une tâche qui échoue à cause d'un hook ou d'une règle du poste est une information sur le
  poste, pas sur l'équipe : la noter et la sortir de la comparaison (`--taches`).

## 4. Les essais, un à la fois

Chaque essai : appliquer le changement seul, construire sous un nom, lancer une passe, remettre
le dépôt en état, lire le bilan. Ne jamais donner à deux essais le même nom de variante : une
reprise saute ce qui est déjà mesuré.

| N° | Hypothèse | Changement | Commandes |
|---|---|---|---|
| 1 | Une demande de code n'a pas besoin de passer par le chef | aucun dans le code | `construire.mjs direct-lea`, puis `lancer.mjs --variante direct-lea --passe 1 --agent lea` |
| 2 | Le chef tient son rôle sur Sonnet | `model: sonnet` dans `equipe/claude.md` | `construire.mjs chef-sonnet`, `lancer.mjs --variante chef-sonnet --passe 1`, puis `git checkout -- equipe/claude.md` |
| 3 | Le chef tient son rôle à effort moyen | `effort: medium` dans `equipe/claude.md` | `construire.mjs chef-medium`, `lancer.mjs --variante chef-medium --passe 1`, puis `git checkout -- equipe/claude.md` |
| 4 | Jim et Léa à effort moyen | `effort: medium` dans `equipe/jim.md` et `equipe/lea.md` | `construire.mjs dev-medium`, une passe, puis `git checkout -- equipe/` |

- Ordre conseillé : 1, puis 2 ou 3 selon ce que montre 1. L'essai 4 pèse peu depuis la
  délégation au cas par cas (presque plus de missions sur ces tâches) : à garder pour la fin.
- Attendu, à confirmer : le prix du modèle est le levier. Le 09/12, le chef sur Opus portait
  plus de la moitié de la dépense, et la délégation au cas par cas n'a pas changé le coût
  parce que le code est passé de Sonnet (en mission) à Opus (le chef).
- Seule indication à ce jour pour l'essai 1 : après la fusion du 09/12, `un-agents` envoyée
  droit à Léa a réussi pour 0,12 $ en 52 s, contre 0,28 $ par le chef sur la référence. Une
  tâche, une fois, sur un dépôt qui avait changé : cela valide l'option `--agent` et le détail
  des jetons, pas l'hypothèse.
- Non mesurables avec les cinq tâches actuelles : le seuil de compactage (aucune tâche ne
  dépasse 110 000 jetons de contexte), les sous-agents (aucun lancé), les limites de tours des
  salons. Il faut d'abord des tâches plus longues ou plus dures (`taches.mjs`).

## 5. Garder ou non

- Garder un changement seulement si la réussite est au moins égale et si le gain de coût par
  tâche réussie dépasse le bruit mesuré au point 3. Un gain du même ordre que le bruit : une
  seconde passe de la variante avant de conclure.
- Pour l'essai 1, lire aussi les réponses et les écarts (`out-banc/ecarts/`) : sans le chef,
  personne ne relit. Un coût plus bas avec un travail moins fini n'est pas un gain.
- Un changement gardé : l'appliquer dans le dépôt, noter la décision et la mesure dans
  `docs/decisions.md`, mettre `CLAUDE.md` à jour s'il énonce la règle changée, puis refaire la
  référence (le dépôt n'est plus le même).
- Les garde-fous, les accords, la lecture seule d'Oscar et la relecture de sécurité par Ryan et
  Dwight ne font partie d'aucun essai.

## 6. Avant de commiter les résultats

Le dépôt est public. `docs/banc-equipe/resultats.json` garde les réponses des agents, qui
peuvent citer un chemin du poste, un nom de compte ou un nom de serveur. Avant tout commit
depuis le poste de travail : y chercher le nom du compte Windows, `Users\`, les noms de
serveurs et de produits du lieu, et les retirer. `out-banc/` reste hors de Git.
