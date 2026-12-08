import { describe, expect, it } from 'vitest'
import type { MessageCanal } from '@shared/contrat'
import { composerCanal, decouperMentions, libelleDeJour, libelleEcriture } from './regroupement'

function message(id: string, agentId: string | null, date: string, citeId?: string): MessageCanal {
  return {
    id,
    auteur: agentId ? { type: 'agent', agentId } : { type: 'utilisateur' },
    texte: id,
    date,
    reactions: [],
    ...(citeId ? { citeId } : {})
  }
}

// Heures locales, pour que les jours ne dépendent pas du fuseau de la machine.
const a = (jour: number, h: number, min = 0): string =>
  new Date(2026, 11, jour, h, min).toISOString()
const MAINTENANT = new Date(2026, 11, 8, 15, 0).getTime()

describe('composerCanal', () => {
  it('regroupe les messages consécutifs d’un même auteur', () => {
    const elements = composerCanal(
      [
        message('1', 'lea', a(8, 9)),
        message('2', 'lea', a(8, 9, 2)),
        message('3', 'tom', a(8, 9, 3))
      ],
      MAINTENANT
    )
    const debuts = elements.flatMap((e) => (e.type === 'message' ? [e.debutDeGroupe] : []))
    expect(debuts).toEqual([true, false, true])
  })

  it('coupe le groupe après un long silence', () => {
    const elements = composerCanal(
      [message('1', 'lea', a(8, 9)), message('2', 'lea', a(8, 9, 30))],
      MAINTENANT
    )
    const debuts = elements.flatMap((e) => (e.type === 'message' ? [e.debutDeGroupe] : []))
    expect(debuts).toEqual([true, true])
  })

  it('une citation ouvre un nouveau groupe', () => {
    const elements = composerCanal(
      [message('1', 'lea', a(8, 9)), message('2', 'lea', a(8, 9, 1), '1')],
      MAINTENANT
    )
    const debuts = elements.flatMap((e) => (e.type === 'message' ? [e.debutDeGroupe] : []))
    expect(debuts).toEqual([true, true])
  })

  it('met un séparateur de jour avant le premier message et à chaque nouveau jour', () => {
    const elements = composerCanal(
      [
        message('1', 'lea', a(6, 23, 59)),
        message('2', 'lea', a(7, 0, 1)),
        message('3', null, a(8, 10))
      ],
      MAINTENANT
    )
    expect(elements.map((e) => (e.type === 'jour' ? e.libelle : e.message.id))).toEqual([
      expect.stringContaining('6 décembre'),
      '1',
      'Hier',
      '2',
      "Aujourd'hui",
      '3'
    ])
  })

  it('ne regroupe pas deux messages de part et d’autre de minuit', () => {
    const elements = composerCanal(
      [message('1', 'lea', a(7, 23, 59)), message('2', 'lea', a(8, 0, 1))],
      MAINTENANT
    )
    const debuts = elements.flatMap((e) => (e.type === 'message' ? [e.debutDeGroupe] : []))
    expect(debuts).toEqual([true, true])
  })

  it('rend une liste vide pour un canal vide', () => {
    expect(composerCanal([], MAINTENANT)).toEqual([])
  })
})

describe('libelleDeJour', () => {
  it('dit aujourd’hui, hier, puis la date', () => {
    expect(libelleDeJour(a(8, 1), MAINTENANT)).toBe("Aujourd'hui")
    expect(libelleDeJour(a(7, 1), MAINTENANT)).toBe('Hier')
    expect(libelleDeJour(a(2, 1), MAINTENANT)).toMatch(/2 décembre/)
  })
})

describe('decouperMentions', () => {
  it('repère les prénoms de l’équipe, sans tenir compte des majuscules', () => {
    expect(decouperMentions('Salut @tom, tu relis ? Merci @Léa', ['Tom', 'Léa'])).toEqual([
      { type: 'texte', texte: 'Salut ' },
      { type: 'mention', nom: 'tom' },
      { type: 'texte', texte: ', tu relis ? Merci ' },
      { type: 'mention', nom: 'Léa' }
    ])
  })

  it('laisse en texte un @ qui ne désigne personne', () => {
    expect(decouperMentions('écris à @inconnu', ['Tom'])).toEqual([
      { type: 'texte', texte: 'écris à @inconnu' }
    ])
  })

  it('rend le texte seul quand il n’y a pas de mention', () => {
    expect(decouperMentions('rien', ['Tom'])).toEqual([{ type: 'texte', texte: 'rien' }])
  })
})

describe('libelleEcriture', () => {
  it('s’accorde avec le nombre d’agents', () => {
    expect(libelleEcriture([])).toBeNull()
    expect(libelleEcriture(['Léa'])).toBe('Léa écrit…')
    expect(libelleEcriture(['Léa', 'Tom'])).toBe('Léa et Tom écrivent…')
    expect(libelleEcriture(['Léa', 'Tom', 'Kevin'])).toBe('Léa, Tom et Kevin écrivent…')
  })
})
