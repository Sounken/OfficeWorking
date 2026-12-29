import { describe, expect, it } from 'vitest'
import { PROJET_TRANSVERSE_ID } from '@shared/contrat'
import { validerSaisie } from './saisie'

const saisie = {
  nom: '  Point du  matin ',
  projetId: 'p1',
  agentId: 'claude',
  consigne: ' Fais le point. ',
  horaire: { type: 'quotidien', heure: '08:00' },
  peutModifier: false,
  accesWeb: false
}

const horaireDe = (horaire: unknown): unknown => {
  const valide = validerSaisie({ ...saisie, horaire })
  return valide.valide ? valide.saisie.horaire : valide.erreur
}

describe('saisie d’une automatisation', () => {
  it('nettoie le nom et la demande', () => {
    expect(validerSaisie(saisie)).toEqual({
      valide: true,
      saisie: { ...saisie, nom: 'Point du matin', consigne: 'Fais le point.' }
    })
  })

  it('ne donne le droit de modifier que sur un « oui » explicite, jamais sur tous les projets', () => {
    const droit = (changement: object): unknown => {
      const valide = validerSaisie({ ...saisie, ...changement })
      return valide.valide && valide.saisie.peutModifier
    }
    expect(droit({ peutModifier: true })).toBe(true)
    expect(droit({ peutModifier: 'oui' })).toBe(false)
    expect(droit({ peutModifier: undefined })).toBe(false)
    expect(droit({ peutModifier: true, projetId: PROJET_TRANSVERSE_ID })).toBe(false)
    const web = validerSaisie({ ...saisie, accesWeb: 'oui' })
    expect(web.valide && web.saisie.accesWeb).toBe(false)
  })

  it('refuse un intervalle de moins d’une heure ou qui n’est pas entier', () => {
    const refus = "L'intervalle est un nombre entier d'heures, de 1 à 168."
    for (const heures of [0, 0.5, 1.5, 169, '2', NaN]) {
      expect(horaireDe({ type: 'intervalle', heures })).toBe(refus)
    }
    expect(horaireDe({ type: 'intervalle', heures: 1 })).toEqual({ type: 'intervalle', heures: 1 })
  })

  it('refuse une heure impossible et une semaine sans jour', () => {
    expect(horaireDe({ type: 'quotidien', heure: '24:00' })).toBe("Indiquez l'heure du passage.")
    expect(horaireDe({ type: 'jours', jours: [], heure: '08:00' })).toBe(
      'Choisissez au moins un jour de la semaine.'
    )
    expect(horaireDe({ type: 'jours', jours: [5, 1, 1, 9], heure: '08:00' })).toEqual({
      type: 'jours',
      jours: [1, 5],
      heure: '08:00'
    })
  })

  it('refuse ce qui n’est pas une automatisation', () => {
    for (const recu of [null, 'x', {}, { ...saisie, consigne: ' ' }, { ...saisie, id: 3 }]) {
      expect(validerSaisie(recu).valide).toBe(false)
    }
  })
})
