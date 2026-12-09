import { describe, expect, it } from 'vitest'
import type { LectureBase } from '@shared/contrat'
import { JOURNAL_ENTREES_MAX, JOURNAL_JOURS_GARDES, purgerJournal } from './purge-journal'

const MAINTENANT = new Date('2026-12-08T12:00:00.000Z')
const JOUR = 24 * 60 * 60 * 1000

function lecture(date: Date | string, requete = 'SELECT 1'): LectureBase {
  return {
    date: typeof date === 'string' ? date : date.toISOString(),
    agentId: 'kevin',
    connexion: 'compta',
    requete,
    nombreLignes: 1
  }
}

function ilYa(jours: number, ms = 0): Date {
  return new Date(MAINTENANT.getTime() - jours * JOUR - ms)
}

describe('purge du journal des lectures : âge', () => {
  it('garde 30 jours', () => {
    expect(JOURNAL_JOURS_GARDES).toBe(30)
  })

  it('efface une lecture de plus de 30 jours et garde les autres', () => {
    const vieille = lecture(ilYa(31), 'vieille')
    const recente = lecture(ilYa(2), 'récente')
    expect(purgerJournal([vieille, recente], MAINTENANT)).toEqual([recente])
  })

  it('garde une lecture d’exactement 30 jours, efface celle d’une milliseconde de plus', () => {
    const limite = lecture(ilYa(30), 'limite')
    const justeApres = lecture(ilYa(30, 1), 'passée')
    expect(purgerJournal([justeApres, limite], MAINTENANT)).toEqual([limite])
  })

  it('ne touche à rien quand tout est récent, et rend une copie', () => {
    const lectures = [lecture(ilYa(5)), lecture(ilYa(1)), lecture(MAINTENANT)]
    const gardees = purgerJournal(lectures, MAINTENANT)
    expect(gardees).toEqual(lectures)
    expect(gardees).not.toBe(lectures)
  })

  it('rend une liste vide pour un journal vide ou entièrement périmé', () => {
    expect(purgerJournal([], MAINTENANT)).toEqual([])
    expect(purgerJournal([lecture(ilYa(90)), lecture(ilYa(45))], MAINTENANT)).toEqual([])
  })

  it('ne juge pas sur l’âge une date illisible', () => {
    const illisible = lecture('pas une date')
    expect(purgerJournal([illisible], MAINTENANT)).toEqual([illisible])
  })
})

describe('purge du journal des lectures : plafond', () => {
  /** `nombre` lectures d'aujourd'hui, numérotées dans l'ordre du fichier. */
  function serie(nombre: number): LectureBase[] {
    return Array.from({ length: nombre }, (_, i) => lecture(ilYa(0, nombre - i), `requête ${i}`))
  }

  it('plafonne à 1 000 entrées', () => {
    expect(JOURNAL_ENTREES_MAX).toBe(1000)
  })

  it('garde exactement 1 000 entrées sans rien effacer', () => {
    const lectures = serie(1000)
    expect(purgerJournal(lectures, MAINTENANT)).toEqual(lectures)
  })

  it('à 1 001 entrées, efface la plus ancienne seulement', () => {
    const lectures = serie(1001)
    const gardees = purgerJournal(lectures, MAINTENANT)
    expect(gardees).toHaveLength(1000)
    expect(gardees[0].requete).toBe('requête 1')
    expect(gardees[999].requete).toBe('requête 1000')
  })

  it('applique l’âge d’abord : les périmées ne prennent pas la place des récentes', () => {
    const vieilles = Array.from({ length: 5 }, (_, i) => lecture(ilYa(40), `vieille ${i}`))
    const recentes = serie(1000)
    expect(purgerJournal([...vieilles, ...recentes], MAINTENANT)).toEqual(recentes)
  })
})
