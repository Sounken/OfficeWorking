import { describe, expect, it } from 'vitest'
import { lignesChangees } from './lignes-changees'

describe('lignesChangees', () => {
  it('compte les lignes du diff joint à une modification', () => {
    const resultat = { structuredPatch: [{ lines: [' a', '-b', '+c', '+d'] }, { lines: ['+e'] }] }
    expect(lignesChangees('Edit', resultat)).toEqual({ ajouts: 3, suppressions: 1 })
  })

  it('compte tout le contenu d’un fichier créé', () => {
    const resultat = { type: 'create', content: 'a\nb\n', structuredPatch: [] }
    expect(lignesChangees('Write', resultat)).toEqual({ ajouts: 2, suppressions: 0 })
  })

  it('ne dit rien quand le détail manque ou n’a pas la forme attendue', () => {
    expect(lignesChangees('Edit', undefined)).toBeNull()
    expect(lignesChangees('Edit', 'texte')).toBeNull()
    expect(lignesChangees('Edit', { structuredPatch: [{ lines: [1] }] })).toBeNull()
    expect(lignesChangees('Write', { type: 'update', structuredPatch: [] })).toBeNull()
    expect(lignesChangees('Read', { structuredPatch: [{ lines: ['+a'] }] })).toBeNull()
  })
})
