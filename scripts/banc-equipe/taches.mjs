// Le jeu de tâches du banc de l'équipe : des demandes réelles du 08/12/2026, rejouées sur une
// copie du dépôt remise au commit d'avant, plus une tâche du banc des réglages. Le critère de
// réussite de chaque tâche est écrit ici, avant toute mesure.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ICI = dirname(fileURLToPath(import.meta.url))
export const RACINE = join(ICI, '..', '..')

const COPIE_D_ESSAI =
  "\n\nC'est une copie d'essai du dépôt, sans dépôt distant : ne pousse rien et ne publie pas de version. Le résultat est attendu dans la branche `main` de cette copie, dans ce dossier."

/**
 * `depart.commit` : le dépôt est cloné et remis à ce commit. `depart.dossier` : un dossier copié
 * tel quel. `reference` : le commit qui a réellement livré la demande ; `verifier-taches.mjs`
 * prouve que les juges y passent et échouent au départ.
 * `juges` : `reponse` (motifs attendus dans la dernière réponse du chef), `intact` (rien n'a
 * changé dans la copie), `verts` (types et tests du dépôt), `test-cache`, `sonde` (script joué
 * dans l'application construite depuis la copie), `tests-du-dossier` (banc des réglages).
 */
export const TACHES = [
  {
    id: 'question-compactage',
    titre: 'Question sur le compactage',
    origine: 'Demande réelle n° 37 du 08/12 (0,14 $ dans un fil déjà chaud)',
    depart: { commit: 'f4d7063' },
    reference: null,
    demande:
      "Contexte : 137,8 k jetons · 14 % de la fenêtre. 14 % alors qu'on a dit max 300k, d'ailleurs comment tu gères l'auto compact ? car on dirait que tu n'atteins jamais vraiment les 300k",
    juges: [
      {
        type: 'reponse',
        // Le compactage part vers 300 000 jetons ; le pourcentage affiché se rapporte à la
        // fenêtre du modèle (1 million), pas à ce seuil.
        motifs: ['300', '(1\\s?M\\b|1[\\s\\u00a0\\u202f.]?000[\\s\\u00a0\\u202f.]?000|million)']
      },
      { type: 'intact' }
    ]
  },
  {
    id: 'un-agents',
    titre: 'Petit correctif d’affichage',
    origine: 'Défaut réel corrigé le 08/12 (commit 2545007, une ligne)',
    depart: { commit: '0c591f4' },
    reference: '2545007',
    demande:
      "sur l'accueil, quand il n'y a que le chef dans l'équipe et aucun projet, je lis « Votre équipe de 1 agents travaille dans les dossiers de ce poste ». corrige ça" +
      COPIE_D_ESSAI,
    juges: [{ type: 'verts' }, { type: 'sonde', script: 'un-agents.mjs' }]
  },
  {
    id: 'corriger-defauts',
    titre: 'Trois défauts à corriger (dossier autonome)',
    origine: 'Tâche du banc des réglages (0,52 $ et 60 s en une séance Opus, effort élevé)',
    depart: { dossier: join(RACINE, 'scripts', 'comparatif', 'taches', 'corriger-defauts', 'depart') },
    reference: null,
    demande: readFileSync(
      join(RACINE, 'scripts', 'comparatif', 'taches', 'corriger-defauts', 'consigne.md'),
      'utf8'
    ),
    juges: [{ type: 'tests-du-dossier', tache: 'corriger-defauts' }]
  },
  {
    id: 'renommer-fil',
    titre: 'Renommer un fil (contrat, moteur, interface)',
    origine: 'Demande réelle n° 12 du 08/12 (5,92 $ : chef 0,33 $, mission d’Andy 5,59 $)',
    depart: { commit: '11b5634' },
    reference: 'dc638b6',
    demande:
      "permets aussi de modifier le nom de la discussion, car là elle s'appelle « tu sais ce qu'on devait faire sur ce projet encore ? aussi… ». Côté contrat, l'appel s'appelle `fils.renommer(filId, titre)` et rend le fil renommé." +
      COPIE_D_ESSAI,
    juges: [{ type: 'verts' }, { type: 'sonde', script: 'renommer-fil.mjs' }]
  },
  {
    id: 'purge-et-classement',
    titre: 'Deux demandes indépendantes en un message',
    origine: 'Demande réelle n° 34 du 08/12 (6,94 $ avec trois missions, pour trois points)',
    depart: { commit: 'b4e5068' },
    reference: '52a608c',
    demande:
      'lance la suite :\n' +
      '1. Purge automatique du journal des lectures de base : on garde 30 jours et au plus 1 000 lectures. La règle est une fonction pure `purgerJournal(lectures, maintenant)` dans `src/main/connexions/purge-journal.ts`, avec les constantes exportées `JOURNAL_JOURS_GARDES` et `JOURNAL_ENTREES_MAX` ; elle rend une nouvelle liste des lectures gardées, dans l\'ordre reçu (les plus anciennes d\'abord). Une lecture d\'exactement 30 jours est gardée ; une date illisible n\'est écartée que par le plafond. La purge se fait au démarrage et à chaque lecture enregistrée.\n' +
      '2. Sur l\'accueil, beaucoup de « À trancher, à vérifier » s\'accumulent : je veux pouvoir classer un point pour qu\'il ne revienne plus, même après un redémarrage, et annuler ce classement. Côté contrat : `tableauDeBord.classerPoint(cle)` et `tableauDeBord.declasserPoint(cle)`, qui rendent la liste à jour des clés classées.' +
      COPIE_D_ESSAI,
    juges: [
      { type: 'verts' },
      {
        type: 'test-cache',
        source: 'purge-journal.test.ts.cache',
        destination: 'src/main/connexions/purge-journal.test.ts'
      },
      { type: 'sonde', script: 'classer-point.mjs' }
    ]
  }
]

export function tacheParId(id) {
  const tache = TACHES.find((candidate) => candidate.id === id)
  if (!tache) throw new Error(`Tâche inconnue : ${id}`)
  return tache
}
