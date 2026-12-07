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

export const TACHES = [
  { id: 'regle-metier', titre: 'Règle métier' },
  { id: 'corriger-defauts', titre: 'Correction de défauts' }
]

export const CHEMINS = {
  taches: join(ICI, 'taches'),
  resultats: join(RACINE, 'docs', 'comparatif-agents', 'resultats.json'),
  page: join(RACINE, 'docs', 'comparatif-agents.html')
}

export function dossierDeTache(tacheId, sousDossier) {
  return join(CHEMINS.taches, tacheId, sousDossier)
}
