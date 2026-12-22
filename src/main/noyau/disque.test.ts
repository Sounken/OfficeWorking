import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ajouterAuJournal, avecReprises } from './disque'
import { analyserLignes } from './json'

function erreurDe(code: string): NodeJS.ErrnoException {
  return Object.assign(new Error(code), { code })
}

describe('avecReprises', () => {
  it('reprend quand un autre programme tient le fichier', () => {
    const attendre = vi.fn()
    let essais = 0
    const resultat = avecReprises(() => {
      essais += 1
      if (essais < 3) throw erreurDe('EPERM')
      return 'écrit'
    }, attendre)
    expect(resultat).toBe('écrit')
    expect(attendre).toHaveBeenCalledTimes(2)
  })

  it('finit par rendre l’erreur si le fichier reste tenu', () => {
    const operation = vi.fn(() => {
      throw erreurDe('EBUSY')
    })
    expect(() => avecReprises(operation, () => undefined)).toThrow('EBUSY')
    expect(operation).toHaveBeenCalledTimes(6)
  })

  it('ne reprend pas une erreur qu’attendre ne règle pas', () => {
    const operation = vi.fn(() => {
      throw erreurDe('ENOSPC')
    })
    expect(() => avecReprises(operation, () => undefined)).toThrow('ENOSPC')
    expect(operation).toHaveBeenCalledTimes(1)
  })
})

describe('journaux', () => {
  let dossier: string
  beforeEach(() => {
    dossier = mkdtempSync(join(tmpdir(), 'ow-journal-'))
  })
  afterEach(() => rmSync(dossier, { recursive: true, force: true, maxRetries: 5 }))

  it('ajoute une ligne à un journal absent, puis à la suite', () => {
    const chemin = join(dossier, 'fil.jsonl')
    ajouterAuJournal(chemin, '{"a":1}')
    ajouterAuJournal(chemin, '{"a":2}')
    expect(readFileSync(chemin, 'utf8')).toBe('{"a":1}\n{"a":2}\n')
  })

  it('après une ligne coupée, garde la suivante et ignore la coupée', () => {
    const chemin = join(dossier, 'fil.jsonl')
    writeFileSync(chemin, '{"a":1}\n{"a":', 'utf8')
    ajouterAuJournal(chemin, '{"a":3}')
    expect(analyserLignes(readFileSync(chemin, 'utf8'))).toEqual({
      valeurs: [{ a: 1 }, { a: 3 }],
      illisibles: 1
    })
  })
})
