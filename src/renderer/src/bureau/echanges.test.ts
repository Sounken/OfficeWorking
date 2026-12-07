import { describe, expect, it } from 'vitest'
import type { ActiviteAgent, Agent, Fil, Mission } from '@shared/contrat'
import { attribuerPostes } from './attribution'
import { echangesDesMissions } from './echanges'
import { PLACES_VISITE, POSTES, REPARTITION_DES_POSTES } from './plan'
import {
  avancer,
  creerMonde,
  estArrive,
  paroleDe,
  placeDe,
  type Echange,
  type EntreeSimulation,
  type Monde
} from './simulation'

const IMAGE_MS = 50
const IDS = ['chef', 'jim', 'lea', 'tom']

function aleaFixe(graine = 1): () => number {
  let etat = graine
  return () => {
    etat = (etat * 1664525 + 1013904223) % 4294967296
    return etat / 4294967296
  }
}

function entree(
  echanges: Echange[],
  activites: Record<string, ActiviteAgent> = {}
): EntreeSimulation {
  return {
    equipe: IDS.map((id) => ({ id, prenom: id })),
    activites,
    mouvementReduit: false,
    echanges
  }
}

function personnage(m: Monde, id: string): Monde['personnages'][number] {
  const p = m.personnages.find((q) => q.agentId === id)
  if (!p) throw new Error(`${id} absent du monde`)
  return p
}

/** La place où l'on se tient pour parler à l'agent assis à son poste. */
function visiteDe(id: string): (typeof PLACES_VISITE)[number] | undefined {
  const numero = attribuerPostes(
    IDS.map((i) => ({ id: i, prenom: i })),
    REPARTITION_DES_POSTES
  ).get(id)
  return PLACES_VISITE.find((pl) => pl.poste === POSTES[numero ?? -1]?.poste)
}

/** Avance jusqu'à ce que la condition soit vraie ; échoue après `limiteMs`. */
function jusqua(
  m: Monde,
  e: EntreeSimulation,
  condition: (m: Monde) => boolean,
  limiteMs = 60_000
): Monde {
  const alea = aleaFixe()
  let monde = m
  for (let t = 0; t < limiteMs && !condition(monde); t += IMAGE_MS) {
    monde = avancer(monde, e, IMAGE_MS, alea)
  }
  expect(condition(monde)).toBe(true)
  return monde
}

const CONFIER: Echange = {
  id: 'm1:confiee',
  de: 'chef',
  vers: 'jim',
  texte: 'jim, une mission : relire le plan',
  reponse: 'Je m’en occupe.'
}

describe('échanges entre agents dans le bureau', () => {
  it('fait marcher celui qui confie une mission jusqu’au poste du collègue, même s’il travaille', () => {
    const e = entree([CONFIER], { chef: 'travaille', jim: 'travaille' })
    const m = jusqua(creerMonde(), e, (monde) => paroleDe(monde, 'chef') !== null)
    const chef = personnage(m, 'chef')
    expect(placeDe(chef)).toBe(visiteDe('jim'))
    expect(estArrive(chef)).toBe(true)
    expect(paroleDe(m, 'chef')).toBe(CONFIER.texte)
    expect(paroleDe(m, 'jim')).toBeNull()
  })

  it('fait répondre le collègue, puis renvoie chacun à son poste, une seule fois', () => {
    const e = entree([CONFIER], { chef: 'travaille', jim: 'travaille' })
    let m = jusqua(creerMonde(), e, (monde) => paroleDe(monde, 'jim') !== null)
    expect(paroleDe(m, 'jim')).toBe(CONFIER.reponse)
    expect(paroleDe(m, 'chef')).toBeNull()
    m = jusqua(m, e, (monde) => {
      const chef = personnage(monde, 'chef')
      return chef.sortie === null && placeDe(chef)?.genre === 'poste' && estArrive(chef)
    })
    const alea = aleaFixe(7)
    for (let t = 0; t < 30_000; t += IMAGE_MS) {
      m = avancer(m, e, IMAGE_MS, alea)
      expect(personnage(m, 'chef').sortie).toBeNull()
    }
  })

  it('laisse à sa place un agent qui attend un accord : l’échange est écarté', () => {
    const e = entree([CONFIER], { chef: 'attend_accord' })
    let m = creerMonde()
    const alea = aleaFixe()
    for (let t = 0; t < 20_000; t += IMAGE_MS) {
      m = avancer(m, e, IMAGE_MS, alea)
      expect(placeDe(personnage(m, 'chef'))?.genre).toBe('attente')
      expect(paroleDe(m, 'chef')).toBeNull()
    }
    expect(m.echangesPris).toContain(CONFIER.id)
  })

  it('fait attendre son tour à un second échange du même agent', () => {
    const second: Echange = { ...CONFIER, id: 'm2:confiee', vers: 'lea', texte: 'lea, une mission' }
    const e = entree([CONFIER, second], { chef: 'travaille' })
    let m = jusqua(creerMonde(), e, (monde) => paroleDe(monde, 'chef') === CONFIER.texte)
    expect(m.echangesPris).not.toContain(second.id)
    m = jusqua(m, e, (monde) => paroleDe(monde, 'chef') === second.texte)
    expect(placeDe(personnage(m, 'chef'))).toBe(visiteDe('lea'))
  })

  it('lâche de petites phrases pendant les pauses, une seule à la fois par personnage', () => {
    const e = entree([])
    const alea = aleaFixe(3)
    const phrases = new Set<string>()
    let m = creerMonde()
    for (let t = 0; t < 900_000; t += IMAGE_MS) {
      m = avancer(m, e, IMAGE_MS, alea)
      for (const id of IDS) {
        const phrase = paroleDe(m, id)
        if (phrase) phrases.add(phrase)
      }
      expect(m.paroles.length).toBeLessThanOrEqual(IDS.length)
    }
    expect(phrases.size).toBeGreaterThan(3)
  })
})

function agent(id: string, estChef = false): Agent {
  return { id, nom: id.toUpperCase(), estChef } as Agent
}

function fil(id: string, type: Fil['type'], participants: string[]): Fil {
  return { id, type, participants } as Fil
}

function mission(etat: Mission['etat'], debut: number, fin: number | null): Mission {
  return {
    id: 'm1',
    titre: 'relire le plan',
    agentId: 'jim',
    filOrigineId: 'f1',
    etat,
    debut: new Date(debut).toISOString(),
    fin: fin === null ? null : new Date(fin).toISOString()
  } as Mission
}

describe('échanges tirés des missions', () => {
  const equipe = [agent('chef', true), agent('jim'), agent('lea')]
  const LANCEMENT = 1_000_000

  it('envoie celui qui confie la mission la donner, puis l’agent la rendre', () => {
    const fils = [fil('f1', 'direct', ['lea'])]
    const enCours = echangesDesMissions(
      [mission('en_cours', LANCEMENT + 10, null)],
      fils,
      equipe,
      LANCEMENT
    )
    expect(enCours).toEqual([
      {
        id: 'm1:confiee',
        de: 'lea',
        vers: 'jim',
        texte: 'JIM, une mission : relire le plan',
        reponse: 'Je m’en occupe.'
      }
    ])
    const livree = echangesDesMissions(
      [mission('livree', LANCEMENT + 10, LANCEMENT + 20)],
      fils,
      equipe,
      LANCEMENT
    )
    expect(livree.map((e) => [e.id, e.de, e.vers])).toEqual([
      ['m1:confiee', 'lea', 'jim'],
      ['m1:rendue', 'jim', 'lea']
    ])
    expect(livree[1].texte).toBe('C’est fait : relire le plan')
  })

  it('prend le chef d’équipe quand la mission part d’un salon', () => {
    const fils = [fil('f1', 'salon', ['lea', 'jim'])]
    const echanges = echangesDesMissions(
      [mission('en_cours', LANCEMENT, null)],
      fils,
      equipe,
      LANCEMENT
    )
    expect(echanges[0].de).toBe('chef')
  })

  it('ne rejoue pas ce qui date d’avant le lancement, ni une mission interrompue', () => {
    const fils = [fil('f1', 'direct', ['chef'])]
    expect(
      echangesDesMissions(
        [mission('livree', LANCEMENT - 20, LANCEMENT - 10)],
        fils,
        equipe,
        LANCEMENT
      )
    ).toEqual([])
    const finieDepuis = echangesDesMissions(
      [mission('echouee', LANCEMENT - 20, LANCEMENT + 5)],
      fils,
      equipe,
      LANCEMENT
    )
    expect(finieDepuis.map((e) => e.id)).toEqual(['m1:rendue'])
    expect(finieDepuis[0].texte).toBe('Je bloque sur : relire le plan')
    expect(
      echangesDesMissions(
        [mission('interrompue', LANCEMENT - 20, LANCEMENT + 5)],
        fils,
        equipe,
        LANCEMENT
      )
    ).toEqual([])
  })

  it('n’invente pas d’échange quand l’agent s’est confié la mission à lui-même', () => {
    const fils = [fil('f1', 'direct', ['jim'])]
    expect(
      echangesDesMissions([mission('en_cours', LANCEMENT, null)], fils, equipe, LANCEMENT)
    ).toEqual([])
  })
})
