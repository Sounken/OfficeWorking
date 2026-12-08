import { describe, expect, it } from 'vitest'
import type { ActiviteAgent } from '@shared/contrat'
import { attribuerPostes } from './attribution'
import { NOMBRE_POSTES, PLACE_PAR_ID, POSTES, REPARTITION_DES_POSTES, coutCase } from './plan'
import {
  VITESSE,
  avancer,
  creerMonde,
  estArrive,
  orateurEnReunion,
  placeDe,
  postureDe,
  type EntreeSimulation,
  type Monde
} from './simulation'

/** Hasard reproductible (générateur congruentiel), pour des tests stables. */
function aleaFixe(graine = 1): () => number {
  let etat = graine
  return () => {
    etat = (etat * 1664525 + 1013904223) % 4294967296
    return etat / 4294967296
  }
}

const IMAGE_MS = 50

function simuler(
  monde: Monde,
  entree: EntreeSimulation,
  dureeMs: number,
  alea = aleaFixe(),
  aChaqueImage?: (m: Monde, precedent: Monde) => void
): Monde {
  let m = monde
  for (let t = 0; t < dureeMs; t += IMAGE_MS) {
    const suivant = avancer(m, entree, IMAGE_MS, alea)
    aChaqueImage?.(suivant, m)
    m = suivant
  }
  return m
}

function equipe(n: number): string[] {
  return Array.from({ length: n }, (_, i) => `agent-${i}`)
}

function entree(
  ids: string[],
  activites: Record<string, ActiviteAgent>,
  mouvementReduit = false
): EntreeSimulation {
  return { equipe: membres(ids), activites, mouvementReduit }
}

function membres(ids: string[]): EntreeSimulation['equipe'] {
  return ids.map((id) => ({ id, prenom: id }))
}

/** Le poste que la règle d'attribution donne à l'agent dans cette équipe. */
function posteAttendu(ids: string[], id: string): (typeof POSTES)[number] | undefined {
  const numero = attribuerPostes(membres(ids), REPARTITION_DES_POSTES).get(id)
  return numero === undefined ? undefined : POSTES[numero]
}

function personnage(m: Monde, id: string): Monde['personnages'][number] {
  const p = m.personnages.find((q) => q.agentId === id)
  if (!p) throw new Error(`${id} absent du monde`)
  return p
}

describe('simulation du bureau', () => {
  it('mène chaque activité à sa destination', () => {
    const ids = equipe(4)
    const e = entree(ids, {
      'agent-0': 'travaille',
      'agent-1': 'en_reunion',
      'agent-2': 'attend_accord',
      'agent-3': 'libre'
    })
    const m = simuler(creerMonde(), e, 200)
    expect(placeDe(personnage(m, 'agent-0'))).toBe(posteAttendu(ids, 'agent-0'))
    expect(placeDe(personnage(m, 'agent-1'))?.genre).toBe('reunion')
    expect(placeDe(personnage(m, 'agent-2'))?.genre).toBe('attente')
    expect(placeDe(personnage(m, 'agent-3'))).toBe(posteAttendu(ids, 'agent-3'))
    expect(postureDe(personnage(m, 'agent-0'))).toBe('assis')
    expect(postureDe(personnage(m, 'agent-2'))).toBe('debout')
  })

  it('fait marcher un agent jusqu’à sa nouvelle place, sans téléportation', () => {
    const ids = equipe(1)
    let m = simuler(creerMonde(), entree(ids, { 'agent-0': 'travaille' }), 100)
    const e = entree(ids, { 'agent-0': 'attend_accord' })
    const pasMax = (VITESSE * IMAGE_MS) / 1000 + 1e-9
    m = simuler(m, e, 30_000, aleaFixe(), (suivant, precedent) => {
      const a = personnage(precedent, 'agent-0')
      const b = personnage(suivant, 'agent-0')
      expect(Math.abs(b.x - a.x) + Math.abs(b.y - a.y)).toBeLessThanOrEqual(pasMax)
      expect(Number.isFinite(coutCase(Math.round(b.x), Math.round(b.y)))).toBe(true)
    })
    const p = personnage(m, 'agent-0')
    expect(estArrive(p)).toBe(true)
    expect(placeDe(p)?.genre).toBe('attente')
    expect(p.direction).toBe('haut')
  })

  it('redirige proprement un agent qui change d’activité en chemin', () => {
    const ids = equipe(1)
    let m = simuler(creerMonde(), entree(ids, { 'agent-0': 'travaille' }), 100)
    m = simuler(m, entree(ids, { 'agent-0': 'en_reunion' }), 1_500)
    const enRoute = personnage(m, 'agent-0')
    expect(postureDe(enRoute)).toBe('marche')
    const pasMax = (VITESSE * IMAGE_MS) / 1000 + 1e-9
    m = simuler(m, entree(ids, { 'agent-0': 'attend_accord' }), 30_000, aleaFixe(), (s, pr) => {
      const a = personnage(pr, 'agent-0')
      const b = personnage(s, 'agent-0')
      expect(Math.abs(b.x - a.x) + Math.abs(b.y - a.y)).toBeLessThanOrEqual(pasMax)
      // Toujours sur un axe : jamais en diagonale entre deux cases.
      expect(Number.isInteger(b.x) || Number.isInteger(b.y)).toBe(true)
    })
    // Il attend un accord : il fait les cent pas entre deux places d'attente près de son poste.
    expect(placeDe(personnage(m, 'agent-0'))?.genre).toBe('attente')
    let arrive = false
    simuler(m, entree(ids, { 'agent-0': 'attend_accord' }), 10_000, aleaFixe(), (s) => {
      arrive ||= estArrive(personnage(s, 'agent-0'))
    })
    expect(arrive).toBe(true)
  })

  it('ne donne jamais la même place à deux agents', () => {
    const ids = equipe(12)
    const activites: ActiviteAgent[] = ['libre', 'travaille', 'en_reunion', 'attend_accord']
    const alea = aleaFixe(7)
    let m = creerMonde()
    for (let etape = 0; etape < 40; etape++) {
      const e = entree(
        ids,
        Object.fromEntries(ids.map((id) => [id, activites[Math.floor(alea() * 4)]]))
      )
      m = simuler(m, e, 3_000, alea, (s) => {
        const places = s.personnages.map((p) => p.placeId).filter((id) => id !== null)
        expect(new Set(places).size).toBe(places.length)
      })
    }
  })

  it('installe au coin détente les agents au-delà des postes', () => {
    const ids = equipe(NOMBRE_POSTES + 4)
    const e = entree(ids, Object.fromEntries(ids.map((id) => [id, 'travaille' as const])))
    const m = simuler(creerMonde(), e, 200)
    for (let i = 0; i < NOMBRE_POSTES; i++) {
      expect(placeDe(m.personnages[i])).toBe(posteAttendu(ids, ids[i]))
    }
    for (let i = NOMBRE_POSTES; i < ids.length; i++) {
      expect(placeDe(m.personnages[i])?.genre).toMatch(/^detente/)
    }
  })

  it('reste cohérente quand toutes les places d’un genre sont prises', () => {
    const ids = equipe(40)
    const e = entree(ids, Object.fromEntries(ids.map((id) => [id, 'en_reunion' as const])))
    const m = simuler(creerMonde(), e, 1_000)
    const places = m.personnages.map((p) => p.placeId).filter((id) => id !== null)
    expect(new Set(places).size).toBe(places.length)
    expect(m.personnages).toHaveLength(40)
    expect(m.personnages.slice(0, 8).every((p) => placeDe(p)?.genre === 'reunion')).toBe(true)
  })

  it('garde sa place à qui l’avait quand un autre agent arrive', () => {
    const ids = equipe(3)
    let m = simuler(
      creerMonde(),
      entree(ids, { 'agent-1': 'en_reunion', 'agent-2': 'libre' }),
      30_000
    )
    const premiere = personnage(m, 'agent-1').placeId
    m = simuler(m, entree(ids, { 'agent-0': 'en_reunion', 'agent-1': 'en_reunion' }), 30_000)
    expect(personnage(m, 'agent-1').placeId).toBe(premiere)
    expect(personnage(m, 'agent-0').placeId).not.toBe(premiere)
  })

  it('fait apparaître et disparaître un agent sans déranger les autres', () => {
    let m = simuler(creerMonde(), entree(equipe(2), { 'agent-0': 'travaille' }), 100)
    const avant = personnage(m, 'agent-0')
    m = simuler(m, entree(equipe(3), { 'agent-0': 'travaille', 'agent-2': 'travaille' }), 100)
    expect(personnage(m, 'agent-0')).toMatchObject({ x: avant.x, y: avant.y })
    expect(placeDe(personnage(m, 'agent-2'))).toBe(posteAttendu(equipe(3), 'agent-2'))
    m = simuler(m, entree(['agent-0', 'agent-2'], { 'agent-0': 'travaille' }), 100)
    expect(m.personnages.map((p) => p.agentId)).toEqual(['agent-0', 'agent-2'])
  })

  it('pose directement chacun à sa place quand le mouvement est réduit', () => {
    const ids = equipe(2)
    let m = simuler(creerMonde(), entree(ids, {}, true), 100)
    m = avancer(m, entree(ids, { 'agent-0': 'en_reunion' }, true), 16, aleaFixe())
    expect(estArrive(personnage(m, 'agent-0'))).toBe(true)
    expect(placeDe(personnage(m, 'agent-0'))?.genre).toBe('reunion')
  })

  it('laisse sortir les agents libres de temps en temps, jamais plus de trois à la fois', () => {
    const ids = equipe(8)
    let sortiesVues = 0
    let maximum = 0
    simuler(creerMonde(), entree(ids, {}), 600_000, aleaFixe(3), (s) => {
      const dehors = s.personnages.filter((p) => p.sortie).length
      maximum = Math.max(maximum, dehors)
      if (dehors > 0) sortiesVues++
    })
    expect(sortiesVues).toBeGreaterThan(0)
    expect(maximum).toBeLessThanOrEqual(3)
  })

  it('ramène à son poste un agent libre sorti dès qu’il se met au travail', () => {
    const ids = equipe(8)
    let m = simuler(creerMonde(), entree(ids, {}), 120_000, aleaFixe(5))
    const sorti = m.personnages.find((p) => p.sortie)
    expect(sorti).toBeDefined()
    m = simuler(m, entree(ids, { [sorti!.agentId]: 'travaille' }), 40_000)
    const p = personnage(m, sorti!.agentId)
    expect(p.sortie).toBeNull()
    expect(PLACE_PAR_ID.get(p.placeId!)?.genre).toBe('poste')
    expect(estArrive(p)).toBe(true)
  })

  it('met fin à une visite dès que le collègue visité se met au travail', () => {
    const ids = equipe(8)
    const alea = aleaFixe(11)
    let m = creerMonde()
    const enVisite = (): Monde['personnages'][number] | undefined =>
      m.personnages.find(
        (p) => p.sortie && PLACE_PAR_ID.get(p.sortie.placeId)?.genre === 'visite' && estArrive(p)
      )
    for (let t = 0; t < 1_200_000 && !enVisite(); t += IMAGE_MS) {
      m = avancer(m, entree(ids, {}), IMAGE_MS, alea)
    }
    const visiteur = enVisite()
    expect(visiteur).toBeDefined()
    const visite = PLACE_PAR_ID.get(visiteur!.sortie!.placeId)
    const collegue = ids.find((id) => posteAttendu(ids, id)?.poste === visite?.poste)
    expect(collegue).toBeDefined()
    m = avancer(m, entree(ids, { [collegue!]: 'travaille' }), IMAGE_MS, alea)
    expect(personnage(m, visiteur!.agentId).sortie).toBeNull()
  })

  it('fait parler à tour de rôle les agents assis en réunion', () => {
    const ids = equipe(3)
    const e = entree(ids, Object.fromEntries(ids.map((id) => [id, 'en_reunion' as const])))
    let m = simuler(creerMonde(), e, 200)
    const orateurs = new Set<string>()
    // Les scènes durent jusqu'à quatre répliques : il faut plusieurs tours pour que chacun parle.
    m = simuler(m, e, 90_000, aleaFixe(), (s) => {
      const o = orateurEnReunion(s, e)
      if (o) orateurs.add(o)
    })
    expect(orateurs.size).toBe(3)
    expect(m.personnages).toHaveLength(3)
  })
})
