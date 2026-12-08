import { describe, expect, it } from 'vitest'
import {
  FENETRE_AGENT,
  FENETRE_BUREAU,
  creerAlea,
  emplacementsDe,
  graineDepuis,
  memoireVide,
  lieuDit,
  momentDe,
  remplir,
  tirerSujet,
  type Contexte,
  type Memoire,
  type Metier,
  type Participant
} from './grammaire'
import type { GenrePlace } from './plan'
import {
  SCENES_DE_DEUX,
  SCENES_DU_GROUPE,
  TOUS_LES_GABARITS,
  TOUTES_LES_BLAGUES,
  TOUTES_LES_SCENES,
  dit,
  scene,
  sceneGroupe,
  type Intention
} from './repliques'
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
  'souci',
  'p0',
  'p1',
  'p2',
  'p3'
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
  lignes: { agent: Participant; texte: string; cle: string; locuteur: 0 | 1; humour?: boolean }[]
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
      ['Développeur TypeScript / Electron (moteur)', 'Darryl', 'moteur'],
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

// ---------- Humour ----------

const EQUIPE_LARGE: Participant[] = [
  ...EQUIPE,
  { id: 'dwight', prenom: 'Dwight', metier: 'securite' },
  { id: 'pam', prenom: 'Pam', metier: 'design' },
  { id: 'oscar', prenom: 'Oscar', metier: 'reflexion' },
  { id: 'darryl', prenom: 'Darryl', metier: 'moteur' }
]

// Rien de vexant : ni la clinique, ni les patients, ni la santé, ni la série.
const A_EVITER =
  /clinique|patient|santé|sante|médecin|docteur|malad|symptôm|hôpital|dwight|michael|scranton|dunder|that’s what/i

function texteDeScene(s: { lignes: readonly { texte: string }[] }): string {
  return s.lignes.map((l) => l.texte).join(' ')
}

describe('blagues', () => {
  it('sont au moins 120, toutes distinctes, courtes et sans emplacement', () => {
    const textes = TOUTES_LES_BLAGUES.map((g) => g.texte)
    expect(textes.length).toBeGreaterThanOrEqual(120)
    expect(new Set(textes).size).toBe(textes.length)
    for (const g of TOUTES_LES_BLAGUES) {
      expect(g.humour).toBe(true)
      expect(g.texte.length).toBeLessThanOrEqual(130)
      expect(g.texte).not.toMatch(/[{}]/)
      expect(g.texte).not.toMatch(A_EVITER)
    }
  })

  it('couvrent chaque métier d’au moins dix blagues', () => {
    for (const metier of [
      'dotnet',
      'react',
      'sql',
      'test',
      'securite',
      'redaction',
      'design',
      'reflexion',
      'chef',
      'moteur'
    ] as const) {
      const siennes = TOUTES_LES_BLAGUES.filter((g) => g.metiers?.includes(metier))
      expect(siennes.length, metier).toBeGreaterThanOrEqual(10)
    }
  })

  it('ne disent à chaque métier que des blagues de son métier ou de tout le monde', () => {
    const alea = creerAlea(5)
    const blagues = new Set(TOUTES_LES_BLAGUES.map((g) => g.texte))
    let memoire = memoireVide()
    for (let i = 0; i < 300; i++) {
      const a = { id: `s${i}`, prenom: 'X', metier: 'sql' as const }
      const jouee = scene({ lieu: 'cafe', a, b: null, heure: 15 }, memoire, alea)
      memoire = jouee.memoire
      for (const r of jouee.repliques) {
        const g = TOUTES_LES_BLAGUES.find((x) => x.texte === r.cle)
        if (!g) continue
        expect(blagues.has(r.texte)).toBe(true)
        if (g.metiers) expect(g.metiers).toContain('sql')
      }
    }
  })
})

describe('scènes écrites', () => {
  it('sont au moins 60 à deux, avec 2 à 4 répliques qui se renvoient la balle', () => {
    expect(SCENES_DE_DEUX.length).toBeGreaterThanOrEqual(60)
    expect(SCENES_DE_DEUX.filter((s) => s.humour).length).toBeGreaterThanOrEqual(30)
    for (const s of SCENES_DE_DEUX) {
      expect(s.lignes.length).toBeGreaterThanOrEqual(2)
      expect(s.lignes.length).toBeLessThanOrEqual(4)
      expect(s.lignes.map((l) => l.role)).toEqual([0, 1, 0, 1].slice(0, s.lignes.length))
    }
  })

  it('ont un identifiant unique, des emplacements connus et rien de vexant', () => {
    const ids = TOUTES_LES_SCENES.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const s of TOUTES_LES_SCENES) {
      expect(texteDeScene(s)).not.toMatch(A_EVITER)
      for (const l of s.lignes) {
        for (const nom of emplacementsDe(l.texte)) expect(EMPLACEMENTS_CONNUS.has(nom)).toBe(true)
        expect(l.texte.trim()).not.toBe('')
      }
    }
  })

  it('ne rejouent pas deux fois la même phrase d’affilée dans une scène', () => {
    for (const s of TOUTES_LES_SCENES) {
      const textes = s.lignes.map((l) => l.texte)
      expect(new Set(textes).size).toBe(textes.length)
    }
  })
})

describe('humour sur 1 000 tirages', () => {
  const part = (graine: number): number => {
    const t = jouerLarge(1000, graine)
    const lignes = t.flatMap((x) => x.lignes)
    return lignes.filter((l) => l.humour).length / lignes.length
  }

  it('fait de 25 à 40 % des répliques, quelle que soit la graine', () => {
    for (const graine of [42, 7, 2026]) {
      const p = part(graine)
      expect(p, `graine ${graine}`).toBeGreaterThanOrEqual(0.25)
      expect(p, `graine ${graine}`).toBeLessThanOrEqual(0.4)
    }
  })

  it('tire la réponse de la même scène que l’ouverture, ligne pour ligne', () => {
    const parId = new Map(SCENES_DE_DEUX.map((s) => [s.id, s]))
    const tirages = jouerLarge(1000, 42)
    let ecrites = 0
    for (const t of tirages) {
      const premiere = t.lignes[0]?.cle ?? ''
      if (!premiere.startsWith('duo-')) {
        for (const l of t.lignes) expect(l.cle.startsWith('duo-')).toBe(false)
        continue
      }
      ecrites++
      const id = premiere.split('#')[0]
      const s = parId.get(id)
      expect(s).toBeDefined()
      expect(t.lignes).toHaveLength(s!.lignes.length)
      t.lignes.forEach((l, i) => {
        expect(l.cle).toBe(`${id}#${i}`)
        const autre = l.locuteur === 0 ? t.b : t.a
        expect(l.texte).toBe(s!.lignes[i].texte.replace('{prenom}', autre!.prenom))
        expect(l.humour).toBe(s!.humour)
      })
    }
    expect(ecrites).toBeGreaterThan(150)
  })

  it('applique la mémoire aux blagues et aux scènes comme au reste', () => {
    const bureau: string[] = []
    const parAgent = new Map<string, string[]>()
    let repetitions = 0
    let blagues = 0
    for (const t of jouerLarge(1000, 42)) {
      for (const l of t.lignes) {
        const siens = parAgent.get(l.agent.id) ?? []
        if (bureau.slice(-FENETRE_BUREAU).includes(l.cle)) repetitions++
        if (siens.slice(-FENETRE_AGENT).includes(l.cle)) repetitions++
        if (TOUTES_LES_BLAGUES.some((g) => g.texte === l.cle)) blagues++
        bureau.push(l.cle)
        siens.push(l.cle)
        parAgent.set(l.agent.id, siens)
      }
    }
    expect(blagues).toBeGreaterThan(100)
    expect(repetitions).toBe(0)
  })

  it('produit au moins 10 blagues distinctes', () => {
    const vues = new Set<string>()
    for (const t of jouerLarge(400, 1)) {
      for (const l of t.lignes) {
        if (TOUTES_LES_BLAGUES.some((g) => g.texte === l.cle)) vues.add(l.texte)
      }
    }
    expect(vues.size).toBeGreaterThanOrEqual(10)
  })
})

function jouerLarge(n: number, graine: number): Tirage[] {
  const alea = creerAlea(graine)
  const choisir = <T>(liste: readonly T[]): T => liste[Math.floor(alea() * liste.length)]
  let memoire: Memoire = memoireVide()
  const tirages: Tirage[] = []
  for (let i = 0; i < n; i++) {
    const a = choisir(EQUIPE_LARGE)
    const b = alea() < 0.15 ? null : choisir(EQUIPE_LARGE.filter((p) => p.id !== a.id))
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
        locuteur: r.locuteur,
        humour: r.humour === true
      }))
    })
  }
  return tirages
}

describe('scènes de groupe', () => {
  const parId = new Map(SCENES_DU_GROUPE.map((s) => [s.id, s]))

  it('sont au moins 10, de 3 ou 4 rôles', () => {
    expect(SCENES_DU_GROUPE.length).toBeGreaterThanOrEqual(10)
    for (const s of SCENES_DU_GROUPE) {
      const roles = new Set(s.lignes.map((l) => l.role))
      expect(roles.size).toBeGreaterThanOrEqual(3)
      expect(Math.max(...roles)).toBeLessThanOrEqual(3)
    }
  })

  it('jouent une scène entière, à la machine à café comme en réunion', () => {
    const alea = creerAlea(9)
    let memoire = memoireVide()
    const vues = new Set<string>()
    for (let i = 0; i < 300; i++) {
      const taille = i % 2 === 0 ? 3 : 4
      const participants = [...EQUIPE_LARGE].sort(() => alea() - 0.5).slice(0, taille)
      const lieu = i % 3 === 0 ? 'reunion' : 'cafe'
      const jouee = sceneGroupe({ lieu, participants, heure: alea() * 24 }, memoire, alea)
      memoire = jouee.memoire
      expect(jouee.repliques.length).toBeGreaterThanOrEqual(2)
      for (const r of jouee.repliques) {
        expect(r.locuteur).toBeGreaterThanOrEqual(0)
        expect(r.locuteur).toBeLessThan(taille)
        expect(r.texte).not.toMatch(/[{}]/)
      }
      const id = jouee.repliques[0].cle.split('#')[0]
      const s = parId.get(id)
      if (!s) continue // repli sur une scène à deux : le test du dessous la couvre
      vues.add(id)
      // Toutes les répliques viennent de la même scène, dans l’ordre.
      expect(jouee.repliques.map((r) => r.cle)).toEqual(s.lignes.map((_, k) => `${id}#${k}`))
      // Chaque rôle est tenu par le même agent, et deux rôles ne vont jamais au même.
      const parRole = new Map<number, number>()
      s.lignes.forEach((l, k) => {
        const loc = jouee.repliques[k].locuteur
        expect(parRole.get(l.role) ?? loc).toBe(loc)
        parRole.set(l.role, loc)
      })
      expect(new Set(parRole.values()).size).toBe(parRole.size)
      // Les métiers demandés par la scène sont respectés.
      for (const [role, loc] of parRole) {
        const acceptes = s.roles?.[role]
        if (acceptes) expect(acceptes).toContain(participants[loc].metier)
      }
      // Le lieu de la scène : la réunion n’a pas les scènes du café.
      if (lieu === 'reunion') expect(s.tons).toContain('reunion')
    }
    expect(vues.size).toBeGreaterThanOrEqual(8)
  })

  it('appellent chaque rôle par son prénom, sans accolade restante', () => {
    const participants = EQUIPE_LARGE.slice(0, 4)
    let memoire = memoireVide()
    const alea = creerAlea(4)
    for (let i = 0; i < 100; i++) {
      const jouee = sceneGroupe({ lieu: 'cafe', participants, heure: 9 }, memoire, alea)
      memoire = jouee.memoire
      for (const r of jouee.repliques) expect(r.texte).not.toMatch(/\{p\d\}/)
    }
  })

  it('se replient sur une scène à deux avec deux participants, et ne jouent rien avec un seul', () => {
    const alea = creerAlea(3)
    const deux = sceneGroupe(
      { lieu: 'cafe', participants: EQUIPE.slice(0, 2), heure: 9 },
      memoireVide(),
      alea
    )
    expect(deux.repliques.length).toBeGreaterThanOrEqual(1)
    const seul = sceneGroupe(
      { lieu: 'cafe', participants: EQUIPE.slice(0, 1), heure: 9 },
      memoireVide(),
      alea
    )
    expect(seul.repliques).toEqual([])
  })

  it('redonnent la même scène avec la même graine', () => {
    const rejouer = (g: number): string => {
      const alea = creerAlea(g)
      return sceneGroupe(
        { lieu: 'cafe', participants: EQUIPE_LARGE.slice(0, 4), heure: 9 },
        memoireVide(),
        alea
      )
        .repliques.map((r) => `${r.locuteur}:${r.texte}`)
        .join('|')
    }
    expect(rejouer(5)).toBe(rejouer(5))
  })

  it('disent le lieu sans accolade', () => {
    expect(lieuDit('cafe')).toBe('à la machine à café')
  })
})
