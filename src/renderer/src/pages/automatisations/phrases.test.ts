import { describe, expect, it } from 'vitest'
import type { PassageAutomatisation } from '@shared/contrat'
import { lignesHistorique, phraseHoraire } from './phrases'

describe('horaire en français', () => {
  it('se lit comme une phrase', () => {
    expect(phraseHoraire({ type: 'quotidien', heure: '08:00' })).toBe('Chaque jour à 8 h')
    expect(phraseHoraire({ type: 'jours_ouvres', heure: '14:30' })).toBe(
      'Du lundi au vendredi à 14 h 30'
    )
    expect(phraseHoraire({ type: 'jours', jours: [0, 1, 4], heure: '08:05' })).toBe(
      'Chaque lundi, jeudi et dimanche à 8 h 05'
    )
    expect(phraseHoraire({ type: 'intervalle', heures: 1 })).toBe('Toutes les heures')
    expect(phraseHoraire({ type: 'intervalle', heures: 6 })).toBe('Toutes les 6 heures')
  })
})

describe('historique', () => {
  it('réunit les passages manqués qui se suivent, et eux seuls', () => {
    const passage = (id: string, etat: PassageAutomatisation['etat']): PassageAutomatisation => ({
      id,
      automatisationId: 'a1',
      etat,
      prevuLe: id,
      debut: null,
      fin: null,
      coutUsd: null,
      filId: null,
      raison: null
    })
    const lignes = lignesHistorique([
      passage('6', 'reussi'),
      passage('5', 'manque'),
      passage('4', 'manque'),
      passage('3', 'reussi'),
      passage('2', 'reussi'),
      passage('1', 'manque')
    ])
    expect(lignes.map(({ passage: { id }, nombre, depuis }) => [id, nombre, depuis])).toEqual([
      ['6', 1, '6'],
      ['5', 2, '4'],
      ['3', 1, '3'],
      ['2', 1, '2'],
      ['1', 1, '1']
    ])
  })
})
