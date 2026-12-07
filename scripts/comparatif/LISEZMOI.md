# Banc de comparaison des réglages d'agent

Compare quatre réglages (Opus 5.5 effort élevé et léger, Sonnet 5.5 effort élevé et moyen) sur
deux tâches : écrire une règle métier, corriger trois défauts. Chaque séance tourne comme un
agent de l'application au travail : règles du poste chargées, préréglage Claude Code, aucun
connecteur, tout autorisé dans un dossier temporaire jetable. Les tests cachés de la tâche
jugent ensuite le dossier.

Résultat : `docs/comparatif-agents/resultats.json`, et la page `docs/comparatif-agents.html`.

## Lancer les vraies mesures

Depuis PowerShell, à la racine du dépôt, **sans rien d'autre qui consomme l'abonnement**
(ni autre session Claude Code, ni l'application) : l'écart de la fenêtre de 5 heures mêlerait
les deux.

```
node scripts/comparatif/lancer.mjs
```

- **8 séances** (2 tâches × 4 réglages), l'une après l'autre ; compter 30 à 80 minutes.
  Chacune consomme l'abonnement comme une vraie séance de travail.
- Après chaque séance, le résultat est enregistré et la page régénérée. Une reprise saute ce
  qui est déjà fait ; `--refaire` refait les séances choisies.
- Une séance en erreur (connexion, limite atteinte) arrête le banc sans être enregistrée.
- Refusé si `ANTHROPIC_API_KEY` est définie : les séances seraient facturées à l'API.
- Les dossiers de travail restent dans le dossier temporaire (`comparatif-<tâche>-…`), pour
  relire ce que l'agent a écrit ; leur nom est noté dans les résultats.

Options :

| Option | Effet |
|---|---|
| `--taches regle-metier,corriger-defauts` | tâches à mener (toutes par défaut) |
| `--reglages opus-eleve,opus-leger,sonnet-eleve,sonnet-moyen` | réglages à mener (tous par défaut) |
| `--refaire` | refait les séances choisies même si elles sont enregistrées |
| `--etapes-max 80` | plafond d'étapes de garde d'une séance |
| `--minutes-max 30` | délai de garde d'une séance |
| `--simulation` | aucun appel au SDK : résultats fabriqués, marqués « données simulées » |

Exemple, une seule séance : `node scripts/comparatif/lancer.mjs --taches regle-metier --reglages sonnet-moyen`.

## La part de la fenêtre de 5 heures

Mesurée par l'écart du champ `utilization` de la fenêtre `five_hour` (dans les
`rate_limit_event`) entre le relevé de fin de la séance précédente et celui de fin de la
séance. La première séance d'un lancement n'a donc jamais de mesure. Sans mesure possible, la
page affiche « non mesuré », avec à part une estimation : coût de la séance × points mesurés ÷
coût des séances mesurées.

## Vérifier sans consommer

```
node scripts/comparatif/verifier-taches.mjs                    # solution 100 %, départ en échec
node --test scripts/comparatif/fenetre.test.mjs scripts/comparatif/lecture.test.mjs
node scripts/comparatif/lancer.mjs --simulation                # refusé si des résultats réels existent
node scripts/comparatif/generer-page.mjs                       # page seule, depuis resultats.json
```

## Les tâches

`taches/<tâche>/` : `consigne.md` (ce que l'agent reçoit), `depart/` (copié dans son dossier),
`tests-caches/` et `solution/` (jamais montrés à l'agent). Les tests cachés lisent le dossier
jugé dans la variable `DOSSIER_TESTE`. Après toute retouche d'une tâche, relancer
`verifier-taches.mjs`.
