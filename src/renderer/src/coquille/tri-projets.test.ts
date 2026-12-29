import { describe, expect, it } from 'vitest'
import type { Fil, Projet } from '@shared/contrat'
import { projetsAffiches } from './tri-projets'

const projet = (nom: string, ajouteLe: string): Projet => ({
  id: nom,
  nom,
  chemin: `C:/${nom}`,
  ajouteLe
})
const fil = (projetId: string, modifieLe: string): Fil => ({
  id: `${projetId}-${modifieLe}`,
  type: 'direct',
  projetId,
  titre: 'Fil',
  participants: ['claude'],
  budgetTours: 0,
  creeLe: modifieLe,
  modifieLe
})
const projets = [
  projet('Rééduc planning', '2026-01-01'),
  projet('AnaCheck', '2026-02-01'),
  projet('Tracendo', '2026-03-01')
]
const noms = (liste: Projet[]): string[] => liste.map(({ nom }) => nom)

describe('projets affichés dans la colonne', () => {
  it('cherche dans le nom sans tenir compte de la casse ni des accents', () => {
    expect(noms(projetsAffiches(projets, [], ' reeduc', 'ajout'))).toEqual(['Rééduc planning'])
    expect(projetsAffiches(projets, [], 'absent', 'ajout')).toEqual([])
  })

  it('trie par nom, ou garde l’ordre d’ajout, sans toucher à la liste reçue', () => {
    expect(noms(projetsAffiches(projets, [], '', 'nom'))).toEqual([
      'AnaCheck',
      'Rééduc planning',
      'Tracendo'
    ])
    expect(noms(projetsAffiches(projets, [], '', 'ajout'))).toEqual(noms(projets))
  })

  it("trie par activité : le fil le plus récent, sinon la date d'ajout", () => {
    const fils = [fil('AnaCheck', '2026-01-15'), fil('Rééduc planning', '2026-05-01')]
    expect(noms(projetsAffiches(projets, fils, '', 'activite'))).toEqual([
      'Rééduc planning',
      'Tracendo',
      'AnaCheck'
    ])
  })
})
