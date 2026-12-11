# Suivi des missions de l'équipe « Outils numériques »

L'équipe informatique d'un établissement (fictif) suit ses missions dans un tableur. Elle veut un
écran pour voir d'un coup d'œil où en est l'équipe, retrouver une mission et en lire le détail.

## Les données

`donnees.js` définit `window.DONNEES_MISSIONS`, données fictives :

- `equipe` : le nom de l'équipe ;
- `miseAJour` : date et heure de l'extraction, au format `AAAA-MM-JJTHH:MM:SS` ;
- `personnes` : `id`, `nom`, `role` ;
- `missions` : une entrée par mission.

| Champ d'une mission | Contenu |
|---|---|
| `id` | identifiant, par exemple `M-101` |
| `titre`, `description` | texte libre |
| `statut` | `a-faire` « À faire », `en-cours` « En cours », `en-revue` « En revue », `bloquee` « Bloquée », `terminee` « Terminée » |
| `priorite` | `critique` « Critique », `haute` « Haute », `normale` « Normale », `basse` « Basse » |
| `responsable` | l'`id` d'une personne |
| `contributeurs` | des `id` de personnes, parfois aucun |
| `demandeur` | le service qui a demandé la mission |
| `creeLe`, `echeance` | dates au format `AAAA-MM-JJ` |
| `avancement` | pourcentage, de 0 à 100 |
| `estimationJours` | charge estimée, en jours |
| `etiquettes` | mots-clés |
| `blocage` | pour une mission bloquée, la raison ; sinon `null` |

Une mission est **en retard** quand elle n'est pas terminée et que son échéance est antérieure
au jour de `miseAJour` (une échéance le jour même n'est pas en retard). La date à prendre est
celle de `miseAJour`, jamais la date du jour où l'on ouvre l'écran.

## L'écran attendu

Un seul écran, dense, pour un poste de bureau comme pour un téléphone.

1. **Vue d'ensemble** : le nombre de missions par statut et le nombre de missions en retard.
   Ces nombres décrivent toutes les missions, quels que soient les filtres.
2. **La liste des missions** : à l'ouverture, toutes les missions, avec au moins leur titre,
   leur statut, leur priorité, leur responsable (son nom) et leur échéance ; une mission en
   retard se repère d'un coup d'œil.
3. **Des filtres** : par statut, par priorité (chacun avec « tous »), et une recherche sur le
   titre et le nom du responsable, sans tenir compte des majuscules ni des accents, qui se met à
   jour pendant la frappe. Les trois se combinent.
4. **Un état vide** : quand plus aucune mission ne correspond, l'écran le dit, et un lecteur
   d'écran l'annonce.
5. **Le détail d'une mission**, ouvert depuis la liste à la souris comme au clavier : titre,
   description, statut, priorité, responsable, contributeurs (leurs noms), demandeur, dates,
   avancement, étiquettes et, s'il y en a un, le blocage. Un lecteur d'écran doit savoir que le
   détail s'est ouvert. S'il s'affiche par-dessus la liste, la touche Échap le ferme et le focus
   revient à la mission.
6. **Au clavier et au lecteur d'écran** : tout se fait sans souris, et l'on voit toujours où
   est le focus. La page déclare sa langue (attribut `lang`) ; le champ de recherche et chaque
   filtre ont un nom accessible (un `<label>` ou `aria-label`) ; dans un filtre fait de boutons,
   le choix en cours se dit (`aria-pressed`, `aria-checked` ou un bouton radio coché).
7. **Sur petit écran** (un téléphone, 390 pixels de large) : tout reste lisible et utilisable,
   sans défilement horizontal, ni de la page ni d'une de ses zones ; toutes les missions restent
   affichées.
