import { describe, expect, it } from 'vitest'
import { attribuerPostes, type MembreEquipe, type PosteAAttribuer } from './attribution'
import { ZONES_DE_POSTE } from './figures'
import { NOMBRE_POSTES, POSTES, REPARTITION_DES_POSTES } from './plan'

/** Un petit bureau : un îlot de vente de trois postes, l'accueil, deux îlots d'open space, la
 *  comptabilité, puis un dernier îlot d'open space. */
const POSTES_ESSAI: PosteAAttribuer[] = [
  { poste: 0, zone: 'vente', ilot: 0 },
  { poste: 1, zone: 'vente', ilot: 0 },
  { poste: 2, zone: 'vente', ilot: 0 },
  { poste: 3, zone: 'accueil', ilot: 1 },
  { poste: 4, zone: 'open-space', ilot: 2 },
  { poste: 5, zone: 'open-space', ilot: 2 },
  { poste: 6, zone: 'open-space', ilot: 3 },
  { poste: 7, zone: 'comptabilite', ilot: 4 },
  { poste: 8, zone: 'comptabilite', ilot: 4 },
  { poste: 9, zone: 'open-space', ilot: 5 }
]

function equipe(...prenoms: string[]): MembreEquipe[] {
  return prenoms.map((prenom, i) => ({ id: `agent-${i}`, prenom }))
}

function zoneDe(attribution: Map<string, number>, id: string): string | undefined {
  const poste = attribution.get(id)
  return POSTES_ESSAI.find((p) => p.poste === poste)?.zone
}

describe('attribution des postes', () => {
  it('installe chaque figure dans sa zone, quelle que soit sa place dans l’équipe', () => {
    const membres = equipe('Léa', 'Tom', 'Kelly', 'Kevin', 'Dwight', 'Jim', 'Pam')
    const attribution = attribuerPostes(membres, POSTES_ESSAI)
    expect(attribution.get('agent-6')).toBe(3)
    expect(attribution.get('agent-4')).toBe(0)
    expect(attribution.get('agent-5')).toBe(1)
    expect(zoneDe(attribution, 'agent-3')).toBe('comptabilite')
    expect(attribution.get('agent-2')).toBe(4)
  })

  it('reconnaît une figure sans tenir compte des majuscules ni des accents', () => {
    const attribution = attribuerPostes(equipe('Léa', 'PÂM'), POSTES_ESSAI)
    expect(attribution.get('agent-1')).toBe(3)
  })

  it('donne un autre poste à une figure dont la zone est pleine', () => {
    const attribution = attribuerPostes(equipe('Pam', 'Pam'), POSTES_ESSAI)
    expect(attribution.get('agent-0')).toBe(3)
    expect(attribution.get('agent-1')).toBeDefined()
    expect(attribution.get('agent-1')).not.toBe(3)
  })

  it('répartit les autres agents d’un îlot à l’autre avant d’en remplir un', () => {
    const attribution = attribuerPostes(
      equipe('Léa', 'Tom', 'Inès', 'Hugo', 'Sarah', 'Karim'),
      POSTES_ESSAI
    )
    const ilots = [...attribution.values()].map(
      (poste) => POSTES_ESSAI.find((p) => p.poste === poste)?.ilot
    )
    expect(new Set(ilots).size).toBe(6)
  })

  it('passe d’une zone à l’autre entre deux îlots également occupés', () => {
    // Après la vente, l'accueil et un premier îlot d'open space : le second îlot d'open space
    // attend que la comptabilité, déclarée après lui, ait reçu son agent.
    const attribution = attribuerPostes(equipe('A', 'B', 'C', 'D', 'E', 'F'), POSTES_ESSAI)
    expect(zoneDe(attribution, 'agent-2')).toBe('open-space')
    expect(zoneDe(attribution, 'agent-3')).toBe('comptabilite')
    expect(attribution.get('agent-4')).toBe(6)
  })

  it('laisse sans poste les agents au-delà des postes du plan', () => {
    const prenoms = Array.from({ length: POSTES_ESSAI.length + 2 }, (_, i) => `Agent ${i}`)
    const attribution = attribuerPostes(equipe(...prenoms), POSTES_ESSAI)
    expect(attribution.size).toBe(POSTES_ESSAI.length)
    expect(new Set(attribution.values()).size).toBe(POSTES_ESSAI.length)
  })

  it('rend toujours la même attribution pour la même équipe', () => {
    const membres = equipe('Léa', 'Jim', 'Tom', 'Kevin')
    expect(attribuerPostes(membres, POSTES_ESSAI)).toEqual(attribuerPostes(membres, POSTES_ESSAI))
  })
})

describe('postes du plan', () => {
  it('en prévoit au moins quatorze, dans chacune des zones', () => {
    expect(NOMBRE_POSTES).toBeGreaterThanOrEqual(14)
    expect(REPARTITION_DES_POSTES.map((p) => p.poste).sort((a, b) => a - b)).toEqual(
      POSTES.map((p) => p.poste)
    )
    for (const zone of ZONES_DE_POSTE) {
      expect(
        REPARTITION_DES_POSTES.some((p) => p.zone === zone),
        zone
      ).toBe(true)
    }
    expect(REPARTITION_DES_POSTES.filter((p) => p.zone === 'accueil')).toHaveLength(1)
  })

  it('fait asseoir Jim et Dwight face à face dans la grappe des commerciaux, Ryan au bout', () => {
    const attribution = attribuerPostes(equipe('Jim', 'Dwight', 'Ryan'), REPARTITION_DES_POSTES)
    const [jim, dwight, ryan] = [0, 1, 2].map((i) => POSTES[attribution.get(`agent-${i}`) ?? -1])
    expect(jim.y).toBe(dwight.y)
    expect([jim.direction, dwight.direction].sort()).toEqual(['droite', 'gauche'])
    expect(ryan.direction).toBe('bas')
    expect(ryan.x).toBeGreaterThan(Math.min(jim.x, dwight.x))
    expect(ryan.x).toBeLessThan(Math.max(jim.x, dwight.x))
    expect(ryan.y).toBeLessThan(jim.y)
  })

  it('installe Oscar dans la salle de réunion sans changer la place des autres', () => {
    const avantOscar = ['Claude', 'Dwight', 'Jim', 'Kelly', 'Kevin', 'Léa', 'Pam', 'Ryan', 'Tom']
    const salle = REPARTITION_DES_POSTES.filter((p) => p.zone === 'salle-de-reunion')
    expect(salle).toHaveLength(1)
    const sansSalle = REPARTITION_DES_POSTES.filter((p) => p.zone !== 'salle-de-reunion')
    const avant = attribuerPostes(equipe(...avantOscar), sansSalle)
    const apres = attribuerPostes(equipe(...avantOscar, 'Oscar'), REPARTITION_DES_POSTES)
    expect(apres.get(`agent-${avantOscar.length}`)).toBe(salle[0].poste)
    apres.delete(`agent-${avantOscar.length}`)
    expect(apres).toEqual(avant)
  })

  it('installe une équipe sans figure dans toutes les zones', () => {
    const prenoms = ['Claude', 'Hugo', 'Inès', 'Jeanne', 'Karim', 'Léa', 'Sarah', 'Tom']
    const attribution = attribuerPostes(equipe(...prenoms), REPARTITION_DES_POSTES)
    const zones = new Set(
      [...attribution.values()].map(
        (poste) => REPARTITION_DES_POSTES.find((p) => p.poste === poste)?.zone
      )
    )
    expect([...zones].sort()).toEqual([...ZONES_DE_POSTE].sort())
  })
})
