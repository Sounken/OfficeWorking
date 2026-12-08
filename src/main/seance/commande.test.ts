import { describe, expect, it } from 'vitest'
import { COMMANDE_CARACTERES_MAX, COMMANDE_LIGNES_MAX } from '@shared/contrat'
import { avecSortie, bornerTexte, commandeDepuisEntree, texteDuResultat } from './commande'

describe('bornerTexte', () => {
  it('laisse un texte court tel quel', () => {
    expect(bornerTexte('ok\nfini')).toEqual({ texte: 'ok\nfini', tronque: false })
  })

  it('garde le début et la fin d’une sortie trop longue en lignes, et le dit', () => {
    const lignes = Array.from({ length: 1000 }, (_, i) => `ligne ${i + 1}`)
    const { texte, tronque } = bornerTexte(lignes.join('\n'))
    const gardees = texte.split('\n')
    expect(tronque).toBe(true)
    expect(gardees).toHaveLength(COMMANDE_LIGNES_MAX)
    expect(gardees[0]).toBe('ligne 1')
    expect(gardees.at(-1)).toBe('ligne 1000')
    expect(texte).toContain('801 lignes masquées')
  })

  it('borne aussi en caractères une sortie de peu de lignes', () => {
    const { texte, tronque } = bornerTexte(`${'a'.repeat(30_000)}\n${'z'.repeat(30_000)}`)
    expect(tronque).toBe(true)
    expect([...texte].length).toBeLessThanOrEqual(COMMANDE_CARACTERES_MAX)
    expect(texte.startsWith('aaa')).toBe(true)
    expect(texte.endsWith('zzz')).toBe(true)
    expect(texte).toMatch(/caractères masqués/)
  })

  it('respecte une borne donnée', () => {
    const { texte } = bornerTexte('1\n2\n3\n4\n5\n6', { lignes: 3, caracteres: 1000 })
    expect(texte).toBe('1\n… 4 lignes masquées …\n6')
  })

  it('retire les couleurs du terminal et les retours chariot', () => {
    expect(bornerTexte('\x1b[32mvert\x1b[0m\r\nsuite').texte).toBe('vert\nsuite')
  })

  it('ne coupe pas un emoji en deux', () => {
    const { texte } = bornerTexte('🚀'.repeat(30_000))
    expect(texte).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/)
  })
})

describe('texteDuResultat', () => {
  it('lit une chaîne ou les blocs de texte', () => {
    expect(texteDuResultat('brut')).toBe('brut')
    expect(
      texteDuResultat([
        { type: 'text', text: 'un' },
        { type: 'image', source: {} },
        { type: 'text', text: 'deux' }
      ])
    ).toBe('un\ndeux')
    expect(texteDuResultat(undefined)).toBe('')
  })
})

describe('commandeDepuisEntree', () => {
  it('garde la commande et la description d’un appel PowerShell', () => {
    expect(
      commandeDepuisEntree('PowerShell', {
        command: 'git checkout -- package-lock.json',
        description: 'Revert incidental lockfile change'
      })
    ).toEqual({
      description: 'Revert incidental lockfile change',
      entree: 'git checkout -- package-lock.json',
      sortie: null,
      tronquee: false
    })
  })

  it('sans description, la laisse à null', () => {
    expect(commandeDepuisEntree('Bash', { command: 'ls' })?.description).toBeNull()
  })

  it('ignore les autres outils', () => {
    expect(commandeDepuisEntree('Read', { file_path: 'a.ts' })).toBeNull()
  })

  it('complète la sortie et signale une troncature', () => {
    const commande = commandeDepuisEntree('Bash', { command: 'seq 1000' })!
    const finie = avecSortie(commande, Array.from({ length: 1000 }, (_, i) => i).join('\n'))
    expect(finie.tronquee).toBe(true)
    expect(finie.entree).toBe('seq 1000')
    expect(finie.sortie?.split('\n')).toHaveLength(COMMANDE_LIGNES_MAX)
  })
})
