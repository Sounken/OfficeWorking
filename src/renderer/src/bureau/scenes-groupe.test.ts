// À trois ou plus, le bureau joue une scène de groupe écrite (`sceneGroupe`), pas des paires
// enchaînées : en réunion comme dans un attroupement.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ActiviteAgent } from '@shared/contrat'
import * as repliques from './repliques'
import { PLACES, type Place } from './plan'
import { avancer, creerMonde, type EntreeSimulation, type Monde } from './simulation'
import { PLACES_AUTOUR } from './vie'

vi.mock('./repliques', async (importOriginal) => {
  const original = await importOriginal<typeof import('./repliques')>()
  return {
    ...original,
    scene: vi.fn(original.scene),
    sceneGroupe: vi.fn(original.sceneGroupe)
  }
})

const sceneGroupe = vi.mocked(repliques.sceneGroupe)
const scene = vi.mocked(repliques.scene)

function aleaFixe(graine = 1): () => number {
  let etat = graine
  return () => {
    etat = (etat * 1664525 + 1013904223) % 4294967296
    return etat / 4294967296
  }
}

const EQUIPE = [
  ['claude', 'Claude', 'Chef d’équipe'],
  ['dwight', 'Dwight', 'RSSI'],
  ['jim', 'Jim', 'Développeur .NET'],
  ['kevin', 'Kevin', 'Spécialiste SQL Server'],
  ['lea', 'Léa', 'Développeuse React'],
  ['oscar', 'Oscar', 'Partenaire de réflexion'],
  ['pam', 'Pam', 'Designer d’interface'],
  ['ryan', 'Ryan', 'Alternant cybersécurité'],
  ['tom', 'Tom', 'Testeur']
].map(([id, prenom, role]) => ({ id, prenom, role }))

function reunion(salon: readonly string[], dureeMs: number): Monde {
  const activites: Record<string, ActiviteAgent> = Object.fromEntries(
    salon.map((id) => [id, 'en_reunion' as const])
  )
  const entree: EntreeSimulation = {
    equipe: EQUIPE,
    activites,
    mouvementReduit: false,
    heure: 10.5,
    reunions: [{ id: 's1', participants: salon }]
  }
  const alea = aleaFixe(9)
  let m = creerMonde()
  for (let t = 0; t < dureeMs; t += 50) m = avancer(m, entree, 50, alea)
  return m
}

beforeEach(() => {
  sceneGroupe.mockClear()
  scene.mockClear()
})

describe('scènes de groupe', () => {
  it('joue une scène de groupe pour une réunion de trois, avec les trois', () => {
    reunion(['claude', 'kevin', 'oscar'], 30_000)
    expect(sceneGroupe).toHaveBeenCalled()
    const [demande] = sceneGroupe.mock.calls[0]
    expect(demande.lieu).toBe('reunion')
    expect(demande.participants.map((p) => p.id).sort()).toEqual(['claude', 'kevin', 'oscar'])
    // Pendant la réunion, aucune paire n'est jouée en salle à la place.
    expect(scene.mock.calls.filter(([d]) => d.lieu === 'reunion' && d.b !== null)).toHaveLength(0)
  })

  it('garde la scène à deux pour une réunion de deux', () => {
    reunion(['claude', 'kevin'], 30_000)
    expect(sceneGroupe).not.toHaveBeenCalled()
    expect(scene).toHaveBeenCalled()
  })

  it('limite une scène de réunion à quatre, et fait tourner la table', () => {
    reunion(['claude', 'dwight', 'jim', 'kevin', 'lea', 'oscar'], 120_000)
    expect(sceneGroupe.mock.calls.length).toBeGreaterThanOrEqual(2)
    for (const [demande] of sceneGroupe.mock.calls) {
      expect(demande.participants.length).toBeLessThanOrEqual(4)
      expect(demande.participants.length).toBeGreaterThanOrEqual(3)
    }
    const vus = new Set(sceneGroupe.mock.calls.flatMap(([d]) => d.participants.map((p) => p.id)))
    expect(vus.size).toBe(6)
  })

  it('joue une scène de groupe quand un attroupement de trois est réuni', () => {
    const entree: EntreeSimulation = {
      equipe: EQUIPE,
      activites: {},
      mouvementReduit: true,
      heure: 10
    }
    const alea = aleaFixe(42)
    let m = avancer(creerMonde(), entree, 16, alea)
    // Jim, Pam et Léa se retrouvent autour de la machine à café.
    const cafe = PLACES.find((p) => p.genre === 'cafe') as Place
    const places = [cafe, ...(PLACES_AUTOUR.get(cafe.id) ?? [])]
    expect(places).toHaveLength(3)
    const groupe = ['jim', 'pam', 'lea']
    m = {
      ...m,
      paroles: [],
      personnages: m.personnages.map((p) => {
        const i = groupe.indexOf(p.agentId)
        if (i < 0) return p
        const place = places[i]
        return {
          ...p,
          x: place.x,
          y: place.y,
          chemin: [],
          placeId: place.id,
          sortie: { motif: 'attroupement', placeId: place.id, finA: null, partiA: m.temps, groupe }
        }
      })
    }
    sceneGroupe.mockClear()
    scene.mockClear()
    m = avancer(m, entree, 16, alea)
    expect(sceneGroupe).toHaveBeenCalledTimes(1)
    const [demande] = sceneGroupe.mock.calls[0]
    expect(demande.lieu).toBe('cafe')
    expect(demande.participants.map((p) => p.id).sort()).toEqual([...groupe].sort())
    expect(scene).not.toHaveBeenCalled()
    // Les répliques vont aux membres du groupe.
    expect(m.paroles.length).toBeGreaterThan(0)
    expect(m.paroles.every((q) => groupe.includes(q.agentId))).toBe(true)
  })
})
