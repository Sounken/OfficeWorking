import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => '' } }))

const { changerLignes } = await import('./stockage')

const dossier = mkdtempSync(join(tmpdir(), 'ow-lignes-'))
afterAll(() => rmSync(dossier, { recursive: true, force: true }))

it('changer une ligne d’un journal garde les autres, même abîmées', () => {
  const chemin = join(dossier, 'fil.jsonl')
  writeFileSync(chemin, '{"id":1}\n{"id":2,"tex\n{"id":3}\n', 'utf8')
  changerLignes<{ id: number; vu?: boolean }>(chemin, (ligne) =>
    ligne.id === 3 ? { ...ligne, vu: true } : ligne
  )
  expect(readFileSync(chemin, 'utf8')).toBe('{"id":1}\n{"id":2,"tex\n{"id":3,"vu":true}\n')
})
