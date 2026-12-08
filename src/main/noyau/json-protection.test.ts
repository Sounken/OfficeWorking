import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, describe, expect, it, vi } from 'vitest'

// Le renommage à côté échoue (disque, droits) : le fichier illisible ne doit pas être écrasé.
vi.mock('fs', async (original) => {
  const fs = await original<typeof import('fs')>()
  return {
    ...fs,
    renameSync: vi.fn(() => {
      throw new Error('renommage refusé')
    })
  }
})
vi.mock('electron', () => ({ app: { getPath: () => '' } }))

const { lireJsonTolerant } = await import('./json')
const { ecrireJson } = await import('./stockage')

const dossier = mkdtempSync(join(tmpdir(), 'ow-json-'))
afterAll(() => rmSync(dossier, { recursive: true, force: true }))

describe('fichier illisible impossible à mettre de côté', () => {
  it('rend la valeur par défaut et refuse ensuite de le remplacer', () => {
    const chemin = join(dossier, 'reglages.json')
    writeFileSync(chemin, '{ cassé', 'utf8')
    expect(lireJsonTolerant(chemin, { a: 1 }).valeur).toEqual({ a: 1 })
    expect(() => ecrireJson(chemin, { a: 2 })).toThrow(/n'est pas remplacé/)
    expect(readFileSync(chemin, 'utf8')).toBe('{ cassé')
  })
})
