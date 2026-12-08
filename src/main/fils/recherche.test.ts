import { describe, expect, it } from 'vitest'
import type { Fil, Message } from '@shared/contrat'
import { extraire, normaliser, rechercherDansLesFils, texteCherche } from './recherche'

function fil(id: string, titre: string, modifieLe: string): Fil {
  return {
    id,
    type: 'direct',
    projetId: 'p',
    titre,
    participants: ['lea'],
    budgetTours: 0,
    creeLe: modifieLe,
    modifieLe
  }
}

function message(id: string, filId: string, texte: string, date = '2026-12-08T10:00:00Z'): Message {
  return {
    id,
    filId,
    auteur: { type: 'agent', agentId: 'lea' },
    texte,
    pieces: [],
    actions: [],
    etat: 'termine',
    date,
    coutUsd: null
  }
}

/** Les passages surlignés, tels que l'écran les montre. */
function surligne(resultat: {
  extrait: string
  surlignages: { debut: number; fin: number }[]
}): string[] {
  return resultat.surlignages.map(({ debut, fin }) => resultat.extrait.slice(debut, fin))
}

describe('normalisation du texte comparé', () => {
  it('ignore la casse, les accents et les ligatures', () => {
    expect(normaliser('Écran CŒUR Été').texte).toBe('ecran coeur ete')
  })

  it('réduit chaque suite de blancs à une espace', () => {
    expect(normaliser('a \n\t b').texte).toBe('a b')
  })
})

describe('texte cherché', () => {
  it('refuse un texte trop court, trop long ou illisible', () => {
    expect(() => texteCherche(' a ')).toThrow('au moins 2')
    expect(() => texteCherche('x'.repeat(201))).toThrow('200')
    expect(() => texteCherche(42)).toThrow('illisible')
  })
})

describe('extrait d’un message', () => {
  it('trouve un mot sans tenir compte de la casse ni des accents, et surligne l’original', () => {
    const resultat = extraire('La Clé de la base est refusée.', 'cle')
    expect(resultat?.extrait).toBe('La Clé de la base est refusée.')
    expect(resultat && surligne(resultat)).toEqual(['Clé'])
  })

  it('cherche un texte accentué dans un texte qui ne l’est pas, et l’inverse', () => {
    expect(extraire('Le deploiement est fini', texteCherche('Déploiement'))).not.toBeNull()
    // Accent composé (NFD) dans le texte d'origine : trouvé et surligné en entier.
    const resultat = extraire('Le déploiement est fini', texteCherche('deploiement'))
    expect(resultat && surligne(resultat)).toEqual(['déploiement'])
  })

  it('surligne chaque apparition du passage', () => {
    const resultat = extraire('Test, puis TEST, puis tést.', 'test')
    expect(resultat && surligne(resultat)).toEqual(['Test', 'TEST', 'tést'])
  })

  it('coupe un long message autour du passage, sur une ligne, avec des points de suspension', () => {
    const long = `${'avant '.repeat(40)}le mot cherché\nici ${'après '.repeat(60)}`
    const resultat = extraire(long, texteCherche('mot cherché'))
    expect(resultat).not.toBeNull()
    if (!resultat) return
    expect(resultat.extrait.startsWith('… ')).toBe(true)
    expect(resultat.extrait.endsWith(' …')).toBe(true)
    expect(resultat.extrait).not.toContain('\n')
    expect(resultat.extrait.length).toBeLessThan(200)
    expect(surligne(resultat)).toEqual(['mot cherché'])
    // Aucun mot tronqué au bord.
    expect(resultat.extrait.slice(2).split(' ')[0]).toBe('avant')
  })

  it('trouve un texte qui enjambe un retour à la ligne', () => {
    const resultat = extraire('deux\n\nmots', texteCherche('deux mots'))
    expect(resultat?.extrait).toBe('deux mots')
    expect(resultat && surligne(resultat)).toEqual(['deux mots'])
  })

  it('rend null quand le texte n’apparaît pas', () => {
    expect(extraire('Rien ici', 'absent')).toBeNull()
  })
})

describe('recherche dans les fils', () => {
  const fils = [
    fil('ancien', 'Migration de la base', '2026-12-01T10:00:00Z'),
    fil('recent', 'Écran d’accueil', '2026-12-08T10:00:00Z')
  ]
  const journaux: Record<string, Message[]> = {
    ancien: [message('a1', 'ancien', 'La base est migrée.')],
    recent: [
      message('r1', 'recent', 'Premier jet de l’écran.', '2026-12-08T09:00:00Z'),
      message('r2', 'recent', 'Rien à voir.', '2026-12-08T09:10:00Z'),
      message('r3', 'recent', 'Écran livré.', '2026-12-08T09:20:00Z')
    ]
  }
  const lire = (filId: string): Message[] => journaux[filId] ?? []

  it('rend le titre puis les messages, du fil le plus récent au plus ancien', () => {
    const { resultats, incomplete } = rechercherDansLesFils(fils, lire, 'ECRAN')
    expect(resultats.map((r) => r.messageId)).toEqual([null, 'r3', 'r1'])
    expect(resultats[0]).toMatchObject({ filId: 'recent', auteur: null })
    expect(resultats[1].auteur).toEqual({ type: 'agent', agentId: 'lea' })
    expect(incomplete).toBe(false)
  })

  it('s’arrête au nombre maximal de résultats et se dit incomplète', () => {
    const borne = rechercherDansLesFils(fils, lire, 'ra', { resultatsMax: 2 })
    expect(borne.resultats).toHaveLength(2)
    expect(borne.incomplete).toBe(true)
  })

  it('s’arrête quand le temps est écoulé, sans lire les fils suivants', () => {
    let maintenant = 0
    const lus: string[] = []
    const { resultats, incomplete } = rechercherDansLesFils(
      fils,
      (filId) => {
        lus.push(filId)
        maintenant += 1000
        return lire(filId)
      },
      'base',
      { dureeMaxMs: 500, horloge: () => maintenant }
    )
    expect(lus).toEqual(['recent'])
    expect(resultats).toEqual([])
    expect(incomplete).toBe(true)
  })

  it('ne trouve rien sans se dire incomplète quand tout a été lu', () => {
    expect(rechercherDansLesFils(fils, lire, 'introuvable')).toEqual({
      resultats: [],
      incomplete: false
    })
  })
})
