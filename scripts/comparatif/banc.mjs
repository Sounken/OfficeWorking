// Ce que le banc compare et où il range ses fichiers : la seule source de ces listes, pour le
// lanceur comme pour la page.

import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ICI = dirname(fileURLToPath(import.meta.url))
const RACINE = join(ICI, '..', '..')

/** Ordre de la grille de la page : une ligne par modèle, l'effort le plus fort à gauche. */
export const REGLAGES = [
  {
    id: 'opus-eleve',
    modele: 'opus',
    effort: 'high',
    libelle: 'Opus 5.5',
    effortEnClair: 'effort élevé'
  },
  {
    id: 'opus-leger',
    modele: 'opus',
    effort: 'low',
    libelle: 'Opus 5.5',
    effortEnClair: 'effort léger'
  },
  {
    id: 'sonnet-eleve',
    modele: 'sonnet',
    effort: 'high',
    libelle: 'Sonnet 5.5',
    effortEnClair: 'effort élevé'
  },
  {
    id: 'sonnet-moyen',
    modele: 'sonnet',
    effort: 'medium',
    libelle: 'Sonnet 5.5',
    effortEnClair: 'effort moyen'
  }
]

/**
 * `jugement` dit ce qui juge le dossier rendu : les tests cachés de la tâche, ou, pour
 * l'interface, la copie de la page produite et sa capture.
 */
export const TACHES = [
  { id: 'interface', titre: 'Interface HTML', jugement: 'interface' },
  { id: 'regle-metier', titre: 'Règle métier', jugement: 'tests' },
  { id: 'corriger-defauts', titre: 'Correction de défauts', jugement: 'tests' }
]

const DOSSIER_DES_TACHES = join(ICI, 'taches')

/** Les fichiers produits par le banc, sous `racine` : `docs` du dépôt, ou un autre dossier
 *  pour un essai qui ne doit pas toucher aux vrais résultats. */
export function sortiesDans(racine) {
  return {
    resultats: join(racine, 'comparatif-agents', 'resultats.json'),
    page: join(racine, 'comparatif-agents.html'),
    interface: join(racine, 'comparatif-agents', 'interface'),
    relecture: join(racine, 'comparatif-agents', 'relecture.json')
  }
}

export const CHEMINS = sortiesDans(join(RACINE, 'docs'))

export function dossierDeTache(tacheId, sousDossier) {
  return join(DOSSIER_DES_TACHES, tacheId, sousDossier)
}
