import { describe, expect, it } from 'vitest'
import {
  FENETRE_AGENT,
  FENETRE_BUREAU,
  creerAlea,
  emplacementsDe,
  graineDepuis,
  memoireVide,
  momentDe,
  remplir,
  tirerSujet,
  type Contexte,
  type Memoire,
  type Metier,
  type Participant
} from './grammaire'
import type { GenrePlace } from './plan'
import { TOUS_LES_GABARITS, dit, scene, type Intention } from './repliques'
import { metierDe, vocabulairePour } from './vocabulaire'

const EMPLACEMENTS_CONNUS = new Set([
  'prenom',
  'lieu',
  'titre',
  'moment',
  'objet',
  'unobjet',
  'deobjet',
  'aobjet',
  'tache',
  'souci'
])

const EQUIPE: Participant[] = [
  { id: 'chef', prenom: 'Claude', metier: 'chef' },
  { id: 'jim', prenom: 'Jim', metier: 'dotnet' },
  { id: 'lea', prenom: 'Léa', metier: 'react' },
  { id: 'kevin', prenom: 'Kevin', metier: 'sql' },
  { id: 'tom', prenom: 'Tom', metier: 'test' },
  { id: 'kelly', prenom: 'Kelly', metier: 'redaction' }
]

const LIEUX: GenrePlace[] = [
  'cafe',
  'frigo',
  'fontaine',
  'fenetre',
  'bibliotheque',
  'detente',
  'visite',
  'reunion'
]

interface Tirage {
  a: Participant
  b: Participant | null
  lieu: GenrePlace
  lignes: { agent: Participant; texte: string; cle: string; locuteur: 0 | 1 }[]
}

/** Joue `n` scènes d'affilée avec une même mémoire, comme le bureau : lieux, paires, heures et
 *  solitude tirés au hasard. */
function jouer(n: number, graine: number): Tirage[] {
  const alea = creerAlea(graine)
  const choisir = <T>(liste: readonly T[]): T => liste[Math.floor(alea() * liste.length)]
  let memoire: Memoire = memoireVide()
  const tirages: Tirage[] = []
  for (let i = 0; i < n; i++) {
    const a = choisir(EQUIPE)
    const b = alea() < 0.15 ? null : choisir(EQUIPE.filter((p) => p.id !== a.id))
    const lieu = choisir(LIEUX)
    const jouee = scene({ lieu, a, b, heure: alea() * 24 }, memoire, alea)
    memoire = jouee.memoire
    tirages.push({
      a,
      b,
      lieu,
      lignes: jouee.repliques.map((r) => ({
        agent: r.locuteur === 0 ? a : (b as Participant),
        texte: r.texte,
        cle: r.cle,
        locuteur: r.locuteur
      }))
    })
  }
  return tirages
}

describe('gabarits', () => {
  it('sont au moins 150, tous distincts', () => {
    const textes = TOUS_LES_GABARITS.map((g) => g.texte)
    expect(new Set(textes).size).toBe(textes.length)
    expect(textes.length).toBeGreaterThanOrEqual(150)
  })

  it('n’utilisent que des emplacements connus, et les remplissent tous', () => {
    const sujet = tirerSujet(vocabulairePour('dotnet'), creerAlea(1))
    const contexte: Contexte = {
      prenom: 'Léa',
      lieu: 'à la fenêtre',
      moment: 'matin',
      sujet,
      titre: 'relire le plan'
    }
    for (const g of TOUS_LES_GABARITS) {
      for (const nom of emplacementsDe(g.texte)) expect(EMPLACEMENTS_CONNUS.has(nom)).toBe(true)
      const texte = remplir(g.texte, contexte)
      expect(texte).not.toMatch(/[{}]/)
    }
  })

  it('ne contiennent rien sur la clinique ni sur les patients', () => {
    const interdit = /clinique|patient|dwight|michael|scranton|dunder|that’s what/i
    for (const g of TOUS_LES_GABARITS) expect(g.texte).not.toMatch(interdit)
  })
})

describe('remplissage', () => {
  const sujet = tirerSujet(vocabulairePour('sql'), creerAlea(2))
  const base: Contexte = { moment: 'apres-midi', sujet }

  it('met la majuscule demandée et dit le moment de la journée', () => {
    expect(remplir('{Moment}, ça roule.', base)).toBe('Cet après-midi, ça roule.')
    expect(remplir('Déjà {moment}.', { ...base, moment: 'soir' })).toBe('Déjà ce soir.')
  })

  it('ne relit pas un titre qui contiendrait une accolade, et laisse un emplacement inconnu', () => {
    expect(remplir('Voici : {titre}', { ...base, titre: 'corriger {prenom}' })).toBe(
      'Voici : corriger {prenom}'
    )
    expect(remplir('{inconnu}', base)).toBe('{inconnu}')
  })

  it('accorde les articles du sujet', () => {
    const contexte = (mot: string): Contexte => ({
      ...base,
      sujet: {
        ...sujet,
        objet:
          mot === 'api' ? vocabulairePour('dotnet').objets[0] : vocabulairePour('react').objets[0]
      }
    })
    expect(remplir('{objet} / {unobjet} / {deobjet} / {aobjet}', contexte('api'))).toBe(
      'l’API / une API / de l’API / à l’API'
    )
    expect(remplir('{objet} / {unobjet} / {deobjet} / {aobjet}', contexte('composant'))).toBe(
      'le composant / un composant / du composant / au composant'
    )
  })
})

describe('moment de la journée et métier', () => {
  it('découpe la journée', () => {
    expect([6, 10.9, 11, 13.9, 14, 17.9, 18, 23, 2].map(momentDe)).toEqual([
      'matin',
      'matin',
      'midi',
      'midi',
      'apres-midi',
      'apres-midi',
      'soir',
      'soir',
      'soir'
    ])
  })

  it('reconnaît le métier d’après le rôle, puis le prénom', () => {
    const cas: [string | undefined, string, Metier][] = [
      ['Développeuse React', 'Léa', 'react'],
      ['Développeur .NET', 'Jim', 'dotnet'],
      ['Spécialiste SQL Server', 'Kevin', 'sql'],
      ['Testeur', 'Tom', 'test'],
      ['Chef d’équipe', 'Claude', 'chef'],
      ['Rédactrice', 'Kelly', 'redaction'],
      ['Graphiste et designer d’interface', 'Pam', 'design'],
      ['RSSI, côté gouvernance', 'Dwight', 'securite'],
      ['Alternant en cybersécurité', 'Ryan', 'securite'],
      ['Partenaire de réflexion', 'Oscar', 'reflexion'],
      [undefined, 'Kevin', 'sql'],
      [undefined, 'Inconnu', 'general'],
      ['Comptable', 'Inconnu', 'general']
    ]
    for (const [role, prenom, attendu] of cas) expect(metierDe(role, prenom)).toBe(attendu)
  })

  it('fait parler chaque métier de son vocabulaire', () => {
    const remarques = (metier: Metier): string[] => {
      const alea = creerAlea(11)
      let memoire = memoireVide()
      const textes: string[] = []
      for (let i = 0; i < 300; i++) {
        const jouee = scene(
          { lieu: 'fontaine', a: { id: `t${i}`, prenom: 'X', metier }, b: null, heure: 15 },
          memoire,
          alea
        )
        memoire = jouee.memoire
        textes.push(...jouee.repliques.map((r) => r.texte))
      }
      return textes
    }
    const sql = remarques('sql').join(' ')
    expect(sql).toMatch(/index|jointure|plan d’exécution/)
    expect(sql).not.toMatch(/composant|formulaire|bouton/)
    const react = remarques('react').join(' ')
    expect(react).toMatch(/composant|formulaire|bouton/)
    expect(react).not.toMatch(/jointure|plan d’exécution/)
  })

  it('ne joue un gabarit lié au moment qu’à ce moment', () => {
    const alea = creerAlea(3)
    let memoire = memoireVide()
    const matin = 'Le café du matin, c’est ma vraie réunion de lancement.'
    const vus = { matin: 0, soir: 0 }
    for (let i = 0; i < 400; i++) {
      for (const [moment, heure] of [
        ['matin', 8],
        ['soir', 20]
      ] as const) {
        const jouee = scene(
          { lieu: 'cafe', a: { id: `x${i}`, prenom: 'Léa', metier: 'react' }, b: null, heure },
          memoire,
          alea
        )
        memoire = jouee.memoire
        if (jouee.repliques.some((r) => r.texte === matin)) vus[moment]++
      }
    }
    expect(vus.matin).toBeGreaterThan(0)
    expect(vus.soir).toBe(0)
  })
})

describe('scènes sur 1 000 tirages', () => {
  const tirages = jouer(1000, 42)

  it('ont de 2 à 4 répliques entre deux agents, une seule quand on parle seul', () => {
    for (const t of tirages) {
      if (t.b === null) {
        expect(t.lignes).toHaveLength(1)
        continue
      }
      expect(t.lignes.length).toBeGreaterThanOrEqual(2)
      expect(t.lignes.length).toBeLessThanOrEqual(4)
      // Celui qui ouvre et celui qui répond se renvoient la balle.
      expect(t.lignes.map((l) => l.locuteur)).toEqual([0, 1, 0, 1].slice(0, t.lignes.length))
    }
    const longueurs = new Set(tirages.filter((t) => t.b).map((t) => t.lignes.length))
    expect([...longueurs].sort()).toEqual([2, 3, 4])
  })

  it('ne rejouent aucun gabarit de la fenêtre de mémoire du bureau ni de l’agent', () => {
    const bureau: string[] = []
    const parAgent = new Map<string, string[]>()
    let repetitions = 0
    for (const t of tirages) {
      for (const ligne of t.lignes) {
        const siens = parAgent.get(ligne.agent.id) ?? []
        if (bureau.slice(-FENETRE_BUREAU).includes(ligne.cle)) repetitions++
        if (siens.slice(-FENETRE_AGENT).includes(ligne.cle)) repetitions++
        bureau.push(ligne.cle)
        siens.push(ligne.cle)
        parAgent.set(ligne.agent.id, siens)
      }
    }
    expect(bureau.length).toBeGreaterThan(2000)
    expect(repetitions).toBe(0)
  })

  it('remplissent tous les emplacements', () => {
    for (const t of tirages) {
      for (const ligne of t.lignes) {
        expect(ligne.texte).not.toMatch(/[{}]/)
        expect(ligne.texte.trim()).not.toBe('')
      }
    }
  })

  it('produisent au moins 150 phrases distinctes', () => {
    const distinctes = new Set(tirages.flatMap((t) => t.lignes.map((l) => l.texte)))
    expect(distinctes.size).toBeGreaterThanOrEqual(150)
  })

  it('n’appellent un prénom que dans une scène à deux', () => {
    const prenoms = EQUIPE.map((p) => p.prenom)
    for (const t of tirages.filter((x) => x.b === null)) {
      for (const ligne of t.lignes) {
        for (const prenom of prenoms) expect(ligne.texte).not.toContain(prenom)
      }
    }
  })

  it('redonnent les mêmes scènes avec la même graine, d’autres avec une autre', () => {
    const texte = (g: number): string =>
      jouer(50, g)
        .flatMap((t) => t.lignes.map((l) => l.texte))
        .join('\n')
    expect(texte(7)).toBe(texte(7))
    expect(texte(7)).not.toBe(texte(8))
  })
})

describe('phrases des échanges de mission', () => {
  const INTENTIONS: Intention[] = [
    'confier',
    'accepter',
    'livrer',
    'remercier',
    'bloquer',
    'aider',
    'recevoir',
    'questionner',
    'ecouter'
  ]
  const parleur: Participant = { id: 'lea', prenom: 'Léa', metier: 'react' }

  it('se remplissent toutes, avec le titre de la mission quand il y en a un', () => {
    for (const intention of INTENTIONS) {
      for (let graine = 0; graine < 60; graine++) {
        const { texte } = dit(
          intention,
          parleur,
          { prenom: 'Jim', titre: 'relire le plan', heure: graine % 24 },
          creerAlea(graine)
        )
        expect(texte).not.toMatch(/[{}]/)
        if (['confier', 'livrer', 'bloquer'].includes(intention)) {
          expect(texte).toContain('relire le plan')
        }
      }
    }
  })

  it('varient pour confier, accepter, livrer et remercier', () => {
    for (const intention of ['confier', 'accepter', 'livrer', 'remercier'] as const) {
      const vues = new Set<string>()
      for (let graine = 0; graine < 200; graine++) {
        vues.add(
          dit(
            intention,
            parleur,
            { prenom: 'Jim', titre: 'relire le plan', heure: 9 },
            creerAlea(graineDepuis(`m${graine}`))
          ).texte
        )
      }
      expect(vues.size).toBeGreaterThanOrEqual(7)
    }
  })

  it('ne disent pas de prénom quand personne n’en donne', () => {
    for (let graine = 0; graine < 100; graine++) {
      const { texte } = dit('recevoir', parleur, { heure: 9 }, creerAlea(graine))
      expect(texte).not.toMatch(/[{}]/)
    }
  })
})
