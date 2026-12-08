import { describe, expect, it } from 'vitest'
import type { Reglages } from '@shared/contrat'
import { reglagesRetenus } from './bornes'

const defaut: Reglages = {
  theme: 'systeme',
  nomUtilisateur: 'Damien',
  modeAccord: 'automatique',
  budgetToursParDefaut: 8,
  plafondLignesLecture: 200,
  alerteConsommationActive: true,
  alerteConsommationSeuil: 80,
  notificationsActives: true
}

describe('réglages lus dans le fichier', () => {
  it('garde les valeurs valables et écarte les clés inconnues', () => {
    const lus = reglagesRetenus({ theme: 'sombre', modeAccord: 'demander', intrus: 1 }, defaut)
    expect(lus).toEqual({ ...defaut, theme: 'sombre', modeAccord: 'demander' })
  })

  it('remet la valeur par défaut d’une valeur invalide ou d’un autre type', () => {
    const lus = reglagesRetenus(
      { theme: 'noir', nomUtilisateur: 42, plafondLignesLecture: 3, notificationsActives: 'oui' },
      defaut
    )
    expect(lus).toEqual(defaut)
  })

  it('rend les valeurs par défaut pour un contenu qui n’est pas un objet', () => {
    expect(reglagesRetenus(null, defaut)).toEqual(defaut)
    expect(reglagesRetenus([1, 2], defaut)).toEqual(defaut)
    expect(reglagesRetenus('texte', defaut)).toEqual(defaut)
  })
})
