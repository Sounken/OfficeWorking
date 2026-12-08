import { describe, expect, it } from 'vitest'
import type { ActiviteAgent, Agent, EtatAgent, Fil, Message, Mission } from '@shared/contrat'
import { attribuerPostes } from './attribution'
import {
  echangesDesMessages,
  echangesDesMissions,
  echangesDesQuestions,
  etatsPourLeBureau,
  questionsEnCours,
  reunionsDuBureau
} from './echanges'
import { PLACE_VISITE_PATRON, PLACES_VISITE, POSTES, REPARTITION_DES_POSTES } from './plan'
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
  vers: { agentId: 'jim', reponse: 'Je m’en occupe.' },
  texte: 'jim, une mission : relire le plan'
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
    expect(paroleDe(m, 'jim')).toBe('Je m’en occupe.')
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

  it('fait une tournée : un échange à la fois, le plus proche d’abord, sans repasser au poste', () => {
    const echanges: Echange[] = ['jim', 'lea', 'tom'].map((id) => ({
      id: `m-${id}:confiee`,
      de: 'chef',
      vers: { agentId: id, reponse: 'Oui ?' },
      texte: `${id}, une mission`
    }))
    const e = entree(echanges, { chef: 'travaille' })
    const alea = aleaFixe()
    let m = avancer(creerMonde(), e, IMAGE_MS, alea)
    const chef0 = personnage(m, 'chef')
    const distance = (id: string): number => {
      const v = visiteDe(id)
      return v ? Math.abs(v.x - chef0.x) + Math.abs(v.y - chef0.y) : Infinity
    }
    const ordreAttendu = ['jim', 'lea', 'tom'].sort((a, b) => distance(a) - distance(b))
    expect(m.echangesPris).toHaveLength(1)
    const dits: string[] = []
    for (let t = 0; t < 180_000 && dits.length < 3; t += IMAGE_MS) {
      m = avancer(m, e, IMAGE_MS, alea)
      const phrase = paroleDe(m, 'chef')
      if (phrase && !dits.includes(phrase)) dits.push(phrase)
      // Entre la première visite et la dernière, il ne regagne pas son poste.
      const chef = personnage(m, 'chef')
      if (dits.length < 3) expect(placeDe(chef)?.genre).not.toBe('poste')
    }
    expect(dits).toEqual(ordreAttendu.map((id) => `${id}, une mission`))
  })

  it('fait passer le chef au bureau de l’utilisateur, puis le renvoie travailler', () => {
    const recu: Echange = {
      id: 'msg1:recu',
      de: 'chef',
      vers: 'utilisateur',
      texte: 'Bien reçu, je m’en occupe.'
    }
    const e = entree([recu], { chef: 'travaille' })
    const m = jusqua(creerMonde(), e, (monde) => paroleDe(monde, 'chef') !== null)
    const chef = personnage(m, 'chef')
    expect(placeDe(chef)).toBe(PLACE_VISITE_PATRON)
    expect(paroleDe(m, 'chef')).toBe(recu.texte)
    for (const id of IDS.slice(1)) expect(paroleDe(m, id)).toBeNull()
    // `jusqua` échoue si le chef ne regagne pas son poste.
    jusqua(m, e, (monde) => {
      const p = personnage(monde, 'chef')
      return p.sortie === null && placeDe(p)?.genre === 'poste' && estArrive(p)
    })
  })

  it('fait aller celui qui pose une question au poste du collègue, qui y reste', () => {
    const question: Echange = {
      id: 'f1:question:tom',
      de: 'chef',
      vers: { agentId: 'tom', reponse: 'Je regarde.' },
      texte: 'tom, une question pour toi.'
    }
    const e = entree([question], { chef: 'travaille', tom: 'travaille' })
    const m = jusqua(creerMonde(), e, (monde) => paroleDe(monde, 'tom') !== null)
    expect(placeDe(personnage(m, 'chef'))).toBe(visiteDe('tom'))
    expect(placeDe(personnage(m, 'tom'))?.genre).toBe('poste')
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
      // Une scène programme plusieurs répliques d'avance, mais un personnage n'en dit qu'une à
      // la fois.
      for (const id of IDS) {
        const enCours = m.paroles.filter(
          (q) => q.agentId === id && q.debut <= m.temps && m.temps < q.fin
        )
        expect(enCours.length).toBeLessThanOrEqual(1)
      }
    }
    expect(phrases.size).toBeGreaterThan(3)
  })

  it('joue de vraies conversations : trois répliques ou plus, sans rejouer la même phrase', () => {
    const e = { ...entree([]), heure: 15 }
    const alea = aleaFixe(11)
    const vues: string[] = []
    let plusLongue = 0
    let m = creerMonde()
    for (let t = 0; t < 1_800_000; t += IMAGE_MS) {
      m = avancer(m, e, IMAGE_MS, alea)
      plusLongue = Math.max(plusLongue, m.paroles.length)
      for (const parole of m.paroles) {
        if (!vues.includes(parole.texte)) vues.push(parole.texte)
      }
      expect(m.memoire.bureau.length).toBeLessThanOrEqual(20)
    }
    expect(plusLongue).toBeGreaterThanOrEqual(3)
    expect(vues.length).toBeGreaterThan(30)
    expect(vues.every((texte) => !texte.includes('{'))).toBe(true)
  })

  it('retient dans la mémoire du bureau ce qu’un échange de mission a dit', () => {
    const e = entree([{ ...CONFIER, cles: ['clé-confier', 'clé-accepter'] }], {
      chef: 'travaille',
      jim: 'travaille'
    })
    const m = jusqua(creerMonde(), e, (monde) => paroleDe(monde, 'jim') !== null)
    expect(m.memoire.parAgent.chef).toContain('clé-confier')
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
    expect(enCours).toHaveLength(1)
    const [confiee] = enCours
    expect([confiee.id, confiee.de]).toEqual(['m1:confiee', 'lea'])
    expect(confiee.vers !== 'utilisateur' && confiee.vers.agentId).toBe('jim')
    // Le titre de la mission est dit tel quel, et aucun emplacement ne reste.
    expect(confiee.texte).toContain('relire le plan')
    expect(confiee.texte).toContain('JIM')
    expect(confiee.texte).not.toContain('{')
    expect(confiee.vers !== 'utilisateur' && confiee.vers.reponse).not.toContain('{')
    expect(confiee.cles).toHaveLength(2)
    // Un même échange redit les mêmes mots, même recalculé.
    expect(
      echangesDesMissions([mission('en_cours', LANCEMENT + 10, null)], fils, equipe, LANCEMENT)
    ).toEqual(enCours)
    const livree = echangesDesMissions(
      [mission('livree', LANCEMENT + 10, LANCEMENT + 20)],
      fils,
      equipe,
      LANCEMENT
    )
    expect(livree.map((e) => [e.id, e.de, e.vers !== 'utilisateur' && e.vers.agentId])).toEqual([
      ['m1:confiee', 'lea', 'jim'],
      ['m1:rendue', 'jim', 'lea']
    ])
    expect(livree[1].texte).toContain('relire le plan')
    expect(livree[1].texte).not.toContain('{')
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
    // Échouée : c'est celui qui l'avait confiée qui passe voir l'agent, qui lui dit où il bloque.
    expect(
      finieDepuis.map((e) => [e.id, e.de, e.vers !== 'utilisateur' && e.vers.agentId])
    ).toEqual([['m1:echouee', 'chef', 'jim']])
    const reponse = finieDepuis[0].vers !== 'utilisateur' ? finieDepuis[0].vers.reponse : ''
    expect(reponse).toContain('relire le plan')
    expect(finieDepuis[0].texte).not.toContain('{')
    expect(
      echangesDesMissions(
        [mission('interrompue', LANCEMENT - 20, LANCEMENT + 5)],
        fils,
        equipe,
        LANCEMENT
      )
    ).toEqual([])
  })

  it('envoie aussi le testeur voir l’agent dont la mission a échoué', () => {
    const avecTesteur = [...equipe, { ...agent('tom'), role: 'Testeur' }]
    const fils = [fil('f1', 'direct', ['chef'])]
    const visiteurs = new Set<string>()
    for (let i = 0; i < 20; i++) {
      const echouee = { ...mission('echouee', LANCEMENT - 20, LANCEMENT + 5), id: `m${i}` }
      const [echange] = echangesDesMissions([echouee], fils, avecTesteur, LANCEMENT)
      expect(echange.id).toBe(`m${i}:echouee`)
      expect(echange.vers !== 'utilisateur' && echange.vers.agentId).toBe('jim')
      visiteurs.add(echange.de)
      // Toujours le même visiteur pour une même mission.
      expect(echangesDesMissions([echouee], fils, avecTesteur, LANCEMENT)[0].de).toBe(echange.de)
    }
    expect([...visiteurs].sort()).toEqual(['chef', 'tom'])
  })

  it('n’invente pas d’échange quand l’agent s’est confié la mission à lui-même', () => {
    const fils = [fil('f1', 'direct', ['jim'])]
    expect(
      echangesDesMissions([mission('en_cours', LANCEMENT, null)], fils, equipe, LANCEMENT)
    ).toEqual([])
  })
})

describe('échanges tirés des messages et des questions', () => {
  const equipe = [agent('chef', true), agent('jim'), agent('lea')]
  const LANCEMENT = 1_000_000

  function message(id: string, filId: string, auteur: Message['auteur'], date: number): Message {
    return { id, filId, auteur, date: new Date(date).toISOString() } as Message
  }

  it('envoie le chef au bureau de l’utilisateur pour chaque message reçu depuis le lancement', () => {
    const fils = [fil('f1', 'direct', ['chef']), fil('f2', 'direct', ['jim'])]
    const messages = {
      f1: [
        message('ancien', 'f1', { type: 'utilisateur' }, LANCEMENT - 1),
        message('nouveau', 'f1', { type: 'utilisateur' }, LANCEMENT + 1),
        message('reponse', 'f1', { type: 'agent', agentId: 'chef' }, LANCEMENT + 2)
      ],
      f2: [message('a-jim', 'f2', { type: 'utilisateur' }, LANCEMENT + 1)]
    }
    const recus = echangesDesMessages(messages, fils, equipe, LANCEMENT)
    expect(recus.map((e) => [e.id, e.de, e.vers])).toEqual([
      ['nouveau:recu', 'chef', 'utilisateur']
    ])
    expect(recus[0].texte).toMatch(/\S/)
    expect(recus[0].texte).not.toContain('{')
  })

  it('reconnaît une question : un agent en discussion sur le fil direct d’un collègue', () => {
    const fils = [fil('f1', 'direct', ['chef']), fil('s1', 'salon', ['jim', 'lea'])]
    const etats: Record<string, EtatAgent> = {
      chef: { activite: 'travaille', filId: 'f1', detail: null },
      jim: { activite: 'en_reunion', filId: 'f1', detail: null },
      lea: { activite: 'en_reunion', filId: 's1', detail: null }
    }
    const questions = questionsEnCours(etats, fils)
    expect(questions).toEqual([{ de: 'chef', vers: 'jim', filId: 'f1' }])
    const [echange] = echangesDesQuestions(questions, equipe)
    expect([echange.de, echange.vers !== 'utilisateur' && echange.vers.agentId]).toEqual([
      'chef',
      'jim'
    ])
    // Celui qui répond reste à son poste, au travail, au lieu de partir en réunion.
    const affiches = etatsPourLeBureau(etats, questions, equipe)
    expect(affiches.jim).toEqual({ activite: 'travaille', filId: 'f1', detail: 'répond à CHEF' })
    expect(affiches.lea).toBe(etats.lea)
  })

  it('réunit les agents d’un même salon, et laisse seul celui qui parle à l’utilisateur', () => {
    const etats: Record<string, EtatAgent> = {
      chef: { activite: 'en_reunion', filId: 's1', detail: null },
      jim: { activite: 'en_reunion', filId: 's1', detail: null },
      lea: { activite: 'en_reunion', filId: 'f-lea', detail: null },
      tom: { activite: 'travaille', filId: 's1', detail: null }
    }
    expect(reunionsDuBureau(etats)).toEqual([
      { id: 's1', participants: ['chef', 'jim'] },
      { id: 'f-lea', participants: ['lea'] }
    ])
  })
})
