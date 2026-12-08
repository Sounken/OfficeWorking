// Une journée de bureau simulée, l'heure injectée : ce que voit Damien quand certains travaillent
// et que les autres vivent leur vie.
import { beforeAll, describe, expect, it } from 'vitest'
import type { ActiviteAgent } from '@shared/contrat'
import { attribuerPostes } from './attribution'
import { apparenceAgent } from './personnages'
import { POSTES, REPARTITION_DES_POSTES } from './plan'
import {
  avancer,
  creerMonde,
  estArrive,
  estEnPause,
  paroleDe,
  placeDe,
  type EntreeSimulation,
  type Monde,
  type Personnage
} from './simulation'
import {
  CENT_PAS,
  PLACES_CUISINE,
  affinite,
  estArriveAuBureau,
  heureDArrivee,
  plafondDesPauses
} from './vie'

function aleaFixe(graine = 1): () => number {
  let etat = graine
  return () => {
    etat = (etat * 1664525 + 1013904223) % 4294967296
    return etat / 4294967296
  }
}

const EQUIPE = [
  ['claude', 'Claude', 'Chef d’équipe'],
  ['darryl', 'Darryl', 'Développeur TypeScript / Electron (moteur)'],
  ['dwight', 'Dwight', 'RSSI'],
  ['jim', 'Jim', 'Développeur .NET'],
  ['kelly', 'Kelly', 'Rédactrice'],
  ['kevin', 'Kevin', 'Spécialiste SQL Server'],
  ['lea', 'Léa', 'Développeuse React'],
  ['oscar', 'Oscar', 'Partenaire de réflexion'],
  ['pam', 'Pam', 'Designer d’interface'],
  ['ryan', 'Ryan', 'Alternant cybersécurité'],
  ['tom', 'Tom', 'Testeur']
].map(([id, prenom, role]) => ({ id, prenom, role }))

const IMAGE_MS = 200
const HEURE_DE_DEPART = 9
const DUREE_MS = 8 * 3_600_000
const heureA = (temps: number): number => HEURE_DE_DEPART + temps / 3_600_000

const ATTRIBUTION = attribuerPostes(EQUIPE, REPARTITION_DES_POSTES)
const posteDe = (id: string): (typeof POSTES)[number] => POSTES[ATTRIBUTION.get(id) ?? -1]

/** Jim travaille toute la journée, Pam attend un accord. Les autres sont libres. */
const OCCUPES: Record<string, ActiviteAgent> = { jim: 'travaille', pam: 'attend_accord' }

function entreeA(temps: number, activites = OCCUPES): EntreeSimulation {
  return { equipe: EQUIPE, activites, mouvementReduit: false, heure: heureA(temps) }
}

interface Observations {
  jimQuitteSonPoste: number
  pamLoinDeSonPoste: number
  pamDistance: number
  /** Dépassement le pire du plafond des pauses (0 ou moins : respecté). */
  pirePause: number
  pireDejeuner: number
  /** Plus longue absence du poste d'un agent libre, hors déjeuner, en millisecondes. */
  plusLongueAbsence: number
  aDejeunerA1245: string[]
  dejeunentA1345: number
  attroupements: number
  sortiesCafeMatin: number
  sortiesMatin: number
  sortiesCafeApresMidi: number
  sortiesApresMidi: number
}

let obs: Observations
let finDeJournee: Monde

beforeAll(() => {
  obs = {
    jimQuitteSonPoste: 0,
    pamLoinDeSonPoste: 0,
    pamDistance: 0,
    pirePause: -Infinity,
    pireDejeuner: 0,
    plusLongueAbsence: 0,
    aDejeunerA1245: [],
    dejeunentA1345: 0,
    attroupements: 0,
    sortiesCafeMatin: 0,
    sortiesMatin: 0,
    sortiesCafeApresMidi: 0,
    sortiesApresMidi: 0
  }
  const alea = aleaFixe(42)
  const absentDepuis = new Map<string, number>()
  let m = creerMonde()
  let pamAvant: Personnage | null = null
  const dejaVues = new Set<Personnage['sortie']>()
  for (let t = 0; t < DUREE_MS; t += IMAGE_MS) {
    const heure = heureA(t)
    m = avancer(m, entreeA(t), IMAGE_MS, alea)
    const par = new Map(m.personnages.map((p) => [p.agentId, p]))

    const jim = par.get('jim') as Personnage
    if (t > 0 && (jim.placeId !== posteDe('jim').id || !estArrive(jim) || !jim.present))
      obs.jimQuitteSonPoste++

    const pam = par.get('pam') as Personnage
    const posteDePam = posteDe('pam')
    if (Math.abs(pam.x - posteDePam.x) + Math.abs(pam.y - posteDePam.y) > 5) obs.pamLoinDeSonPoste++
    if (pamAvant) obs.pamDistance += Math.abs(pam.x - pamAvant.x) + Math.abs(pam.y - pamAvant.y)
    pamAvant = pam

    const libresAuBureau = m.personnages.filter(
      (p) => p.present && !OCCUPES[p.agentId] && ATTRIBUTION.has(p.agentId)
    )
    const enPause = libresAuBureau.filter(estEnPause).length
    obs.pirePause = Math.max(obs.pirePause, enPause - plafondDesPauses(libresAuBureau.length))
    obs.pireDejeuner = Math.max(
      obs.pireDejeuner,
      m.personnages.filter((p) => p.sortie?.motif === 'dejeuner').length
    )
    for (const p of m.personnages) {
      const groupe = p.sortie?.motif === 'attroupement' ? p.sortie.groupe : undefined
      if (!groupe || groupe[0] !== p.agentId || !estArrive(p) || dejaVues.has(p.sortie)) continue
      dejaVues.add(p.sortie)
      obs.attroupements++
    }

    for (const p of libresAuBureau) {
      // Une sortie qui commence : où va-t-on, le matin et l'après-midi ?
      const sortie = p.sortie
      if (sortie && estEnPause(p) && sortie.partiA === m.temps && !dejaVues.has(sortie)) {
        dejaVues.add(sortie)
        const genre = sortie.placeId.split(':')[0]
        const cafe = genre === 'cafe' || genre === 'frigo'
        if (heure >= 9 && heure < 10) {
          obs.sortiesMatin++
          if (cafe) obs.sortiesCafeMatin++
        } else if (heure >= 16 && heure < 17) {
          obs.sortiesApresMidi++
          if (cafe) obs.sortiesCafeApresMidi++
        }
      }
      // Retour au poste garanti, hors déjeuner.
      const absent = placeDe(p)?.id !== posteDe(p.agentId).id || !estArrive(p)
      const midi = heure >= 11.9 && heure < 13.7
      if (absent && !midi) {
        const depuis = absentDepuis.get(p.agentId) ?? t
        absentDepuis.set(p.agentId, depuis)
        obs.plusLongueAbsence = Math.max(obs.plusLongueAbsence, t - depuis)
      } else absentDepuis.delete(p.agentId)
    }

    if (Math.abs(heure - 12.75) < IMAGE_MS / 3_600_000 / 2) {
      obs.aDejeunerA1245 = m.personnages
        .filter((p) => p.sortie?.motif === 'dejeuner')
        .map((p) => p.agentId)
    }
    if (Math.abs(heure - 13.75) < IMAGE_MS / 3_600_000 / 2) {
      obs.dejeunentA1345 = m.personnages.filter((p) => p.sortie?.motif === 'dejeuner').length
    }
  }
  finDeJournee = m
}, 120_000)

describe('une journée de bureau (8 h simulées, de 9 h à 17 h)', () => {
  it('ne fait jamais quitter son poste à un agent au travail', () => {
    expect(obs.jimQuitteSonPoste).toBe(0)
  })

  it('fait les cent pas, près de son poste, à l’agent qui attend un accord', () => {
    expect(CENT_PAS.has(posteDe('pam').poste ?? -1)).toBe(true)
    expect(obs.pamLoinDeSonPoste).toBe(0)
    expect(obs.pamDistance).toBeGreaterThan(100)
  })

  it('respecte le plafond des pauses et les places de la cuisine', () => {
    expect(obs.pirePause).toBeLessThanOrEqual(0)
    expect(obs.pireDejeuner).toBeLessThanOrEqual(PLACES_CUISINE.length)
  })

  it('ramène toujours à son poste l’agent libre parti en pause', () => {
    expect(obs.plusLongueAbsence).toBeGreaterThan(0)
    expect(obs.plusLongueAbsence).toBeLessThanOrEqual(3 * 60_000)
  })

  it('envoie déjeuner à la cuisine entre 12 h et 13 h 30, puis chacun revient', () => {
    const libres = EQUIPE.filter((m) => !OCCUPES[m.id]).map((m) => m.id)
    expect(obs.aDejeunerA1245.length).toBeGreaterThanOrEqual(Math.min(libres.length, 6))
    expect(obs.aDejeunerA1245.every((id) => libres.includes(id))).toBe(true)
    expect(obs.dejeunentA1345).toBe(0)
  })

  it('forme des attroupements de collègues qui s’entendent', () => {
    expect(obs.attroupements).toBeGreaterThan(0)
  })

  it('oriente les sorties : plus de cafés le matin que l’après-midi', () => {
    expect(obs.sortiesMatin).toBeGreaterThan(5)
    expect(obs.sortiesApresMidi).toBeGreaterThan(5)
    expect(obs.sortiesCafeMatin / obs.sortiesMatin).toBeGreaterThan(
      obs.sortiesCafeApresMidi / obs.sortiesApresMidi
    )
  })

  it('garde tout le monde au bureau à 17 h', () => {
    expect(finDeJournee.personnages.every((p) => p.present)).toBe(true)
  })
})

describe('le soir', () => {
  /** Simule de `debut` à `fin` (heures) ; rend le monde et le pire nombre d'absents vu. */
  function soiree(
    debut: number,
    fin: number,
    alea = aleaFixe(5)
  ): { m: Monde; absents: number; sorties: number } {
    let m = creerMonde()
    let absents = 0
    let sorties = 0
    const vues = new Set<Personnage['sortie']>()
    for (let t = 0; debut + t / 3_600_000 < fin; t += IMAGE_MS) {
      m = avancer(m, { ...entreeA(0), heure: debut + t / 3_600_000 }, IMAGE_MS, alea)
      absents = Math.max(absents, m.personnages.filter((p) => !p.present).length)
      for (const p of m.personnages) {
        if (p.sortie && estEnPause(p) && !vues.has(p.sortie)) {
          vues.add(p.sortie)
          sorties++
        }
      }
    }
    return { m, absents, sorties }
  }

  it('garde toute l’équipe au bureau de 17 h à 23 h, l’application restée ouverte', () => {
    const { m, absents } = soiree(17, 23)
    expect(absents).toBe(0)
    expect(m.personnages.every((p) => p.present)).toBe(true)
  })

  it('trouve tout le monde là quand on ouvre l’application à 19 h 47', () => {
    const m = avancer(creerMonde(), { ...entreeA(0), heure: 19 + 47 / 60 }, IMAGE_MS, aleaFixe(3))
    expect(m.personnages.every((p) => p.present)).toBe(true)
  })

  it('sort moins le soir que l’après-midi', () => {
    const apresMidi = soiree(15.75, 17.25, aleaFixe(7)).sorties
    const soir = soiree(19.5, 21, aleaFixe(7)).sorties
    expect(apresMidi).toBeGreaterThan(5)
    expect(soir).toBeLessThan(apresMidi)
  })

  it('passe la nuit sans départ, et le matin tout le monde est encore là', () => {
    const { m, absents } = soiree(23.5, 24)
    let monde = m
    const alea = aleaFixe(11)
    for (let t = 0; t < 30 * 60_000; t += IMAGE_MS) {
      monde = avancer(monde, { ...entreeA(0), heure: 8 + t / 3_600_000 }, IMAGE_MS, alea)
      expect(monde.personnages.every((p) => p.present)).toBe(true)
    }
    expect(absents).toBe(0)
  })

  it('ouverte avant 8 h, l’application trouve toute l’équipe déjà là', () => {
    const m = avancer(creerMonde(), { ...entreeA(0), heure: 7.5 }, IMAGE_MS, aleaFixe(2))
    expect(m.personnages.every((p) => p.present)).toBe(true)
  })

  it('ouverte à 8 h, chacun arrive à son heure, avant 9 h', () => {
    const debut = avancer(creerMonde(), { ...entreeA(0), heure: 8 }, IMAGE_MS, aleaFixe(4))
    expect(debut.personnages.filter((p) => !p.present).length).toBeGreaterThan(0)
    const { m } = soiree(8, 9.05)
    expect(m.personnages.every((p) => p.present)).toBe(true)
  })

  it('fait arriver chacun entre 8 h et 9 h', () => {
    for (const { id } of EQUIPE) {
      const arrivee = heureDArrivee(id)
      expect(arrivee).toBeGreaterThanOrEqual(8)
      expect(arrivee).toBeLessThan(9)
      expect(estArriveAuBureau(id, 12)).toBe(true)
      expect(estArriveAuBureau(id, 21)).toBe(true)
      expect(estArriveAuBureau(id, 7)).toBe(true)
    }
  })
})

describe('réunion d’un salon', () => {
  const SALON = ['claude', 'kevin', 'oscar']
  const enReunion = Object.fromEntries(SALON.map((id) => [id, 'en_reunion' as const]))

  it('réunit les participants en salle, les fait parler à tour de rôle, puis une phrase en sortant', () => {
    const alea = aleaFixe(9)
    const entree = (activites: Record<string, ActiviteAgent>): EntreeSimulation => ({
      equipe: EQUIPE,
      activites,
      mouvementReduit: false,
      heure: 10.5,
      reunions: [{ id: 's1', participants: SALON }]
    })
    let m = creerMonde()
    const orateurs = new Set<string>()
    for (let t = 0; t < 90_000; t += 50) {
      m = avancer(m, entree(enReunion), 50, alea)
      for (const p of m.personnages) {
        const genre = placeDe(p)?.genre ?? ''
        if (SALON.includes(p.agentId)) {
          if (estArrive(p)) expect(genre.startsWith('reunion')).toBe(true)
          if (paroleDe(m, p.agentId) !== null && estArrive(p)) orateurs.add(p.agentId)
        } else expect(genre.startsWith('reunion')).toBe(false)
      }
    }
    expect([...orateurs].sort()).toEqual([...SALON].sort())
    // Fin de la réunion : chacun repart, et un seul lâche une phrase dans le couloir.
    m = { ...m, paroles: [] }
    const parleurs = new Set<string>()
    for (let t = 0; t < 8_000; t += 50) {
      m = avancer(m, entree({}), 50, alea)
      for (const id of SALON) {
        if (paroleDe(m, id) === null) continue
        parleurs.add(id)
        const p = m.personnages.find((q) => q.agentId === id) as Personnage
        expect(placeDe(p)?.genre.startsWith('reunion')).toBe(false)
      }
    }
    expect(parleurs.size).toBe(1)
  })
})

describe('Darryl et les agents à venir', () => {
  it('installe Darryl dans le bureau fermé, avec son personnage', () => {
    const poste = REPARTITION_DES_POSTES.find((p) => p.poste === ATTRIBUTION.get('darryl'))
    expect(poste?.zone).toBe('bureau-ferme')
    expect(apparenceAgent('darryl', 'Darryl', 'vert', false).cle).toBe('figure-darryl')
  })

  it('donne un poste libre et un personnage par défaut à un agent créé plus tard', () => {
    const avecZoe = [...EQUIPE, { id: 'zoe', prenom: 'Zoé', role: 'Juriste' }]
    const attribution = attribuerPostes(avecZoe, REPARTITION_DES_POSTES)
    const poste = attribution.get('zoe')
    expect(poste).toBeDefined()
    expect([...ATTRIBUTION.values()]).not.toContain(poste)
    expect(apparenceAgent('zoe', 'Zoé', 'vert', false).cle).toMatch(/^a-/)
  })
})

describe('affinités', () => {
  it('sont symétriques, stables, et plus fortes pour les duos écrits à la main', () => {
    expect(affinite('jim', 'pam')).toBe(affinite('pam', 'jim'))
    expect(affinite('jim', 'pam')).toBeGreaterThan(0.8)
    expect(affinite('lea', 'kelly')).toBe(affinite('kelly', 'lea'))
    expect(affinite('lea', 'kelly')).toBeGreaterThanOrEqual(0.1)
    expect(affinite('lea', 'kelly')).toBeLessThanOrEqual(0.7)
  })
})
