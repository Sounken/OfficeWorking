import { describe, expect, it } from 'vitest'
import type { Agent, Mission } from '@shared/contrat'
import {
  creerAlea,
  emplacementsDe,
  memoireVide,
  nombreEnLettres,
  raccourcirTitre,
  type Faits,
  type Memoire,
  type Participant
} from './grammaire'
import type { GenrePlace } from './plan'
import { scene, sceneGroupe, SCENES_A_FAIT_REEL, SCENES_DE_DEUX } from './repliques'
import { MURMURES, SCENES_CUBICLE } from './repliques-cubicle'
import { FRAICHEUR_DES_FAITS_MS, faitsDesMissions } from './echanges'

const JIM: Participant = { id: 'jim', prenom: 'Jim', metier: 'dotnet' }
const LEA: Participant = { id: 'lea', prenom: 'Léa', metier: 'react' }
const TOM: Participant = { id: 'tom', prenom: 'Tom', metier: 'test' }
const PAM: Participant = { id: 'pam', prenom: 'Pam', metier: 'design' }

/** Joue `n` scènes à deux entre `a` et `b`, en gardant la mémoire ; rend toutes les répliques. */
function jouer(
  n: number,
  graine: number,
  demande: { lieu: GenrePlace; a: Participant; b: Participant | null; faits?: Faits },
  depart: Memoire = memoireVide()
): { repliques: { locuteur: 0 | 1; texte: string; cle: string }[][]; memoire: Memoire } {
  const alea = creerAlea(graine)
  let memoire = depart
  const repliques: { locuteur: 0 | 1; texte: string; cle: string }[][] = []
  for (let i = 0; i < n; i++) {
    const jouee = scene({ ...demande, heure: 15 }, memoire, alea)
    memoire = jouee.memoire
    repliques.push(jouee.repliques)
  }
  return { repliques, memoire }
}

const estFait = (cle: string): boolean => /^cubicle-(livree|occupes|accord|echec)#/.test(cle)

describe('dialogues repris de cubicle', () => {
  it('sont six scènes à deux, mêlées aux scènes du bureau', () => {
    expect(SCENES_CUBICLE).toHaveLength(6)
    for (const s of SCENES_CUBICLE) {
      expect(SCENES_DE_DEUX).toContain(s)
      expect(s.lignes.map((l) => l.role)).toEqual([0, 1])
    }
  })

  it('sont tous tirables, chacun là où il a du sens', () => {
    const lieux: GenrePlace[] = ['visite', 'cafe', 'fontaine']
    const vues = new Set<string>()
    for (const lieu of lieux) {
      // Des agents qui changent : la mémoire par agent ne bride pas le tirage.
      for (let k = 0; k < 40; k++) {
        const a = { ...JIM, id: `a${k}` }
        const b = { ...LEA, id: `b${k}` }
        for (const r of jouer(60, k + 1, { lieu, a, b }).repliques.flat()) vues.add(r.texte)
      }
    }
    for (const s of SCENES_CUBICLE) expect(vues, s.lignes[0].texte).toContain(s.lignes[0].texte)
  })

  it('ne jouent « Joli bureau » qu’au poste d’un collègue, et le café qu’en pause', () => {
    const fontaine = jouer(800, 3, { lieu: 'visite', a: JIM, b: LEA }).repliques.flat()
    expect(fontaine.some((r) => r.texte === 'Café ou thé ?')).toBe(false)
    const cafe = jouer(800, 3, { lieu: 'cafe', a: JIM, b: LEA }).repliques.flat()
    expect(cafe.some((r) => r.texte === 'Joli bureau.')).toBe(false)
  })
})

describe('mots en l’air', () => {
  it('se disent seul, en une seule bulle', () => {
    const textes = new Set(MURMURES.map((g) => g.texte))
    const scenes = jouer(600, 9, { lieu: 'cafe', a: JIM, b: null }).repliques
    const avecMurmure = scenes.filter((s) => s.some((r) => textes.has(r.texte)))
    expect(avecMurmure.length).toBeGreaterThan(0)
    for (const s of avecMurmure) expect(s).toHaveLength(1)
    const vus = new Set(avecMurmure.map((s) => s[0].texte))
    expect([...vus].sort()).toEqual([...textes].sort())
  })

  it('ne viennent pas dans une scène à deux', () => {
    const textes = new Set(MURMURES.map((g) => g.texte))
    const lignes = jouer(600, 9, { lieu: 'cafe', a: JIM, b: LEA }).repliques.flat()
    expect(lignes.some((r) => textes.has(r.texte))).toBe(false)
  })
})

describe('échanges à fait réel', () => {
  it('ne sortent jamais sans fait', () => {
    const lignes = jouer(2000, 4, { lieu: 'cafe', a: JIM, b: LEA }).repliques.flat()
    expect(lignes.some((r) => estFait(r.cle))).toBe(false)
  })

  it('ne sortent pas quand le fait ne vaut pas pour eux', () => {
    const faits: Faits = {
      // Livrée par un collègue absent de la scène.
      livrees: [{ id: 'm1', agentId: 'tom', titre: 'Corriger le menu' }],
      // Un seul occupé hors de la scène (l'autre est l'un d'eux).
      occupes: ['tom', 'jim'],
      // Celui qui attend un accord, ou qui a échoué, est l'un des deux.
      attentes: [{ agentId: 'lea', prenom: 'Léa' }],
      echecs: [{ id: 'm2', agentId: 'jim', prenom: 'Jim' }]
    }
    const lignes = jouer(2000, 5, { lieu: 'cafe', a: JIM, b: LEA, faits }).repliques.flat()
    expect(lignes.some((r) => estFait(r.cle))).toBe(false)
  })

  it('racontent une mission livrée par celui qui l’a livrée, avec son titre raccourci', () => {
    const titre = 'Bureau : reprendre les répliques de cubicle dans le bureau en pixel art'
    for (const [a, b, livreur] of [
      [JIM, LEA, 0],
      [LEA, JIM, 1]
    ] as const) {
      const faits: Faits = { livrees: [{ id: 'm1', agentId: 'jim', titre }] }
      const scenes = jouer(200, 6, { lieu: 'cafe', a, b, faits }).repliques
      const racontees = scenes.filter((s) => s.some((r) => r.cle.startsWith('cubicle-livree#')))
      // Une seule fois : le fait est retenu.
      expect(racontees).toHaveLength(1)
      const [s] = racontees
      expect(s.map((r) => r.locuteur)).toEqual(livreur === 0 ? [0, 1, 0, 1] : [1, 0, 1, 0])
      expect(s[0].texte).toBe(`Je viens de boucler « ${raccourcirTitre(titre)} ».`)
      expect(s[0].texte.length).toBeLessThanOrEqual(70)
      expect(s[1].texte).toBe('Bien. Un truc coriace ?')
      expect([
        'Quelques cas limites, mais les tests les ont attrapés.',
        'Pas vraiment, le cahier des charges était clair.',
        'La relecture a pris plus de temps que le travail.'
      ]).toContain(s[2].texte)
      expect(s[3].texte).toBe('Bien, une de moins au tableau.')
    }
  })

  it('comptent les collègues occupés, à partir de deux', () => {
    const faits: Faits = { occupes: ['tom', 'pam', 'jim'] }
    const lignes = jouer(200, 7, { lieu: 'cafe', a: JIM, b: LEA, faits }).repliques.flat()
    const dit = lignes.filter((r) => r.cle === 'cubicle-occupes#0')
    expect(dit).toHaveLength(1)
    expect(dit[0].texte).toBe('Deux d’entre nous ont la tête dans le guidon.')
    expect(lignes).toContainEqual(
      expect.objectContaining({ texte: 'Alors c’est le bon moment pour un café.' })
    )
  })

  it('citent qui attend un accord, et qui vient d’échouer', () => {
    const faits: Faits = {
      attentes: [{ agentId: 'tom', prenom: 'Tom' }],
      echecs: [{ id: 'm9', agentId: 'pam', prenom: 'Pam' }]
    }
    const lignes = jouer(300, 8, { lieu: 'fontaine', a: JIM, b: LEA, faits }).repliques.flat()
    const textes = lignes.map((r) => r.texte)
    expect(textes).toContain('Tom attend une réponse.')
    expect(textes).toContain('J’espère que quelqu’un répondra vite.')
    expect(textes).toContain('Le lancement de Pam vient d’échouer.')
    expect(textes).toContain('On va réessayer. Sinon, quelqu’un lira les journaux.')
    // Chacun une seule fois.
    expect(textes.filter((t) => t === 'Tom attend une réponse.')).toHaveLength(1)
    for (const t of textes) expect(t).not.toMatch(/[{}]/)
  })

  it('se racontent aussi dans une scène de groupe', () => {
    const faits: Faits = { livrees: [{ id: 'm1', agentId: 'tom', titre: 'Relire le plan' }] }
    const alea = creerAlea(12)
    let memoire = memoireVide()
    const participants = [JIM, LEA, TOM, PAM]
    let racontee: { locuteur: number; texte: string }[] | null = null
    for (let i = 0; i < 100 && !racontee; i++) {
      const jouee = sceneGroupe({ lieu: 'cafe', participants, heure: 10, faits }, memoire, alea)
      memoire = jouee.memoire
      if (jouee.repliques.some((r) => r.cle === 'cubicle-livree#0')) racontee = jouee.repliques
    }
    expect(racontee).not.toBeNull()
    expect(racontee?.[0]).toEqual({
      locuteur: 2,
      texte: 'Je viens de boucler « Relire le plan ».',
      cle: 'cubicle-livree#0',
      humour: false
    })
  })

  it('n’utilisent que leurs emplacements', () => {
    const permis = new Set(['titre', 'qui', 'nombre'])
    for (const s of SCENES_A_FAIT_REEL) {
      for (const l of s.lignes) {
        for (const t of l.textes) for (const nom of emplacementsDe(t)) expect(permis).toContain(nom)
      }
    }
  })
})

describe('raccourcis et nombres', () => {
  it('coupe un titre long à un mot', () => {
    expect(raccourcirTitre('Relire le plan')).toBe('Relire le plan')
    const long = raccourcirTitre('Bureau : reprendre les répliques de cubicle (MIT), et le reste')
    expect(long.endsWith('…')).toBe(true)
    expect(long.length).toBeLessThanOrEqual(41)
    expect(long).toBe('Bureau : reprendre les répliques de…')
  })

  it('écrit les petits nombres en lettres', () => {
    expect([2, 3, 10, 12, 20].map(nombreEnLettres)).toEqual(['deux', 'trois', 'dix', 'douze', '20'])
  })
})

describe('faits des missions', () => {
  const equipe = [
    { id: 'jim', nom: 'Jim' },
    { id: 'lea', nom: 'Léa' }
  ] as Agent[]
  const MAINTENANT = 10_000_000
  const mission = (
    id: string,
    etat: Mission['etat'],
    fin: number | null,
    agentId = 'jim'
  ): Mission =>
    ({
      id,
      titre: `titre ${id}`,
      agentId,
      etat,
      debut: new Date(0).toISOString(),
      fin: fin === null ? null : new Date(fin).toISOString()
    }) as Mission

  it('ne gardent que les missions livrées ou échouées depuis moins de 20 minutes', () => {
    const faits = faitsDesMissions(
      [
        mission('recente', 'livree', MAINTENANT - 60_000),
        mission('ancienne', 'livree', MAINTENANT - FRAICHEUR_DES_FAITS_MS - 1),
        mission('echec', 'echouee', MAINTENANT - 1000, 'lea'),
        mission('vieil-echec', 'echouee', MAINTENANT - FRAICHEUR_DES_FAITS_MS),
        mission('en-cours', 'en_cours', null),
        mission('interrompue', 'interrompue', MAINTENANT - 1000),
        mission('inconnu', 'livree', MAINTENANT - 1000, 'personne'),
        mission('futur', 'livree', MAINTENANT + 1000)
      ],
      equipe,
      MAINTENANT
    )
    expect(faits.livrees).toEqual([{ id: 'recente', agentId: 'jim', titre: 'titre recente' }])
    expect(faits.echecs).toEqual([{ id: 'echec', agentId: 'lea', prenom: 'Léa' }])
  })
})
