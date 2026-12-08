import { describe, expect, it } from 'vitest'
import { PERIODE_DES_GESTES_MS, gesteDuLibre, poseDe } from './gestes'
import { POSTES } from './plan'
import type { Personnage } from './simulation'

const AGENTS = ['claude', 'dwight', 'jim', 'kelly', 'kevin', 'lea', 'pam', 'ryan', 'tom']
const PAS_MS = 100
/** Une heure de bureau, regardée tous les dixièmes de seconde. */
const DUREE_MS = 3_600_000

function assisAuPoste(agentId: string): Personnage {
  const poste = POSTES[0]
  return {
    agentId,
    x: poste.x,
    y: poste.y,
    direction: poste.direction,
    chemin: [],
    placeId: poste.id,
    distance: 0,
    sortie: null,
    prochaineSortieA: Infinity,
    apparuA: 0,
    jauges: { cafe: 0, bavarder: 0, fatigue: 0 },
    present: true,
    activite: 'libre',
    reunion: null,
    centPas: { bout: 0, repartA: null }
  }
}

/** Les plages de temps où l'agent fait ce geste, en millisecondes. */
function plages(agentId: string, geste: 'tasse' | 'etire'): { debut: number; fin: number }[] {
  const resultat: { debut: number; fin: number }[] = []
  let debut: number | null = null
  for (let t = 0; t <= DUREE_MS; t += PAS_MS) {
    const enCours = gesteDuLibre(agentId, t) === geste
    if (enCours && debut === null) debut = t
    if (!enCours && debut !== null) {
      resultat.push({ debut, fin: t })
      debut = null
    }
  }
  return resultat
}

describe('gestes d’un agent libre', () => {
  it('le laisse assis normalement la plupart du temps', () => {
    for (const id of AGENTS) {
      let sansGeste = 0
      for (let t = 0; t < DUREE_MS; t += PAS_MS) if (gesteDuLibre(id, t) === null) sansGeste++
      expect(sansGeste / (DUREE_MS / PAS_MS), id).toBeGreaterThan(0.85)
    }
  })

  it('lui fait boire une gorgée de temps en temps', () => {
    for (const id of AGENTS) {
      const gorgees = plages(id, 'tasse')
      expect(gorgees.length, id).toBeGreaterThanOrEqual(30)
      for (const { debut, fin } of gorgees) expect(fin - debut).toBeLessThanOrEqual(3_000)
    }
  })

  it('garde l’étirement rare et bref', () => {
    let total = 0
    for (const id of AGENTS) {
      const etirements = plages(id, 'etire')
      total += etirements.length
      // Une période sur seize environ : quelques fois par heure, jamais une sur deux.
      expect(etirements.length, id).toBeLessThanOrEqual(DUREE_MS / PERIODE_DES_GESTES_MS / 6)
      for (const { debut, fin } of etirements) expect(fin - debut).toBeLessThanOrEqual(1_500)
    }
    expect(total).toBeGreaterThan(0)
  })

  // Les calendriers sont indépendants : deux étirements peuvent se croiser, rarement, pas plus.
  it('ne fait pas bouger toute l’équipe à la fois', () => {
    let pireGestes = 0
    let pireEtirements = 0
    for (let t = 0; t < DUREE_MS; t += PAS_MS) {
      const gestes = AGENTS.map((id) => gesteDuLibre(id, t))
      pireGestes = Math.max(pireGestes, gestes.filter((g) => g !== null).length)
      pireEtirements = Math.max(pireEtirements, gestes.filter((g) => g === 'etire').length)
    }
    expect(pireGestes).toBeLessThan(AGENTS.length / 2)
    expect(pireEtirements).toBeLessThanOrEqual(2)
  })
})

describe('bâillements', () => {
  const compter = (soir: boolean): number => {
    let n = 0
    for (const id of AGENTS)
      for (let t = 0; t < DUREE_MS; t += PAS_MS) if (gesteDuLibre(id, t, 0, soir) === 'baille') n++
    return n
  }

  it('ne bâille pas en journée quand il est reposé, bâille le soir', () => {
    expect(compter(false)).toBe(0)
    expect(compter(true)).toBeGreaterThan(0)
  })

  it('fait bâiller aussi celui qui travaille le soir, jamais en journée', () => {
    const jour = new Set<string>()
    const soir = new Set<string>()
    for (let t = 0; t < DUREE_MS; t += PAS_MS) {
      jour.add(poseDe(assisAuPoste('jim'), 'travaille', t, false))
      soir.add(poseDe(assisAuPoste('jim'), 'travaille', t, false, true))
    }
    expect(jour.has('baille')).toBe(false)
    expect(soir.has('baille')).toBe(true)
  })
})

describe('pose à son poste', () => {
  it('fait taper celui qui travaille', () => {
    const poses = new Set<string>()
    for (let t = 0; t < 20_000; t += 50)
      poses.add(poseDe(assisAuPoste('jim'), 'travaille', t, false))
    expect(poses).toContain('tape0')
    expect(poses).toContain('tape1')
  })

  it('assoit le libre sans bras levés hors de ses gestes', () => {
    for (let t = 0; t < DUREE_MS; t += PAS_MS) {
      const pose = poseDe(assisAuPoste('pam'), 'libre', t, false)
      const geste = gesteDuLibre('pam', t)
      expect(pose).toBe(geste ?? (pose === 'assis-cligne' ? 'assis-cligne' : 'assis'))
    }
  })

  it('ne fait aucun geste quand le mouvement est réduit', () => {
    for (let t = 0; t < DUREE_MS; t += PAS_MS) {
      expect(['assis', 'assis-cligne']).toContain(poseDe(assisAuPoste('pam'), 'libre', t, true))
    }
  })
})
