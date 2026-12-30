import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clonerDepot } from './clonage'

// Un clonage arrêté en route, avec un objet en lecture seule comme Git en écrit.
vi.mock('../depot/git', () => ({
  agirAvecGit: async (_parent: string, args: string[]) => {
    const objets = join(args.at(-1) ?? '', '.git', 'objects')
    mkdirSync(objets, { recursive: true })
    writeFileSync(join(objets, 'a'), 'x', { mode: 0o444 })
    return { reussi: false, expire: true, detail: null }
  }
}))
vi.mock('./registre', () => ({ cleDeDossier: (d: string) => d, listerProjets: () => [] }))

let parent: string
beforeEach(() => {
  parent = mkdtempSync(join(tmpdir(), 'ow-clonage-'))
})
afterEach(() => rmSync(parent, { recursive: true, force: true }))

it('un clonage arrêté ne laisse rien, sauf le dossier vide qui était déjà là', async () => {
  const cloner = (): ReturnType<typeof clonerDepot> =>
    clonerDepot('https://git.exemple.fr/equipe/appli', parent)
  const dossier = join(parent, 'appli')

  expect(await cloner()).toMatchObject({ reussi: false })
  expect(existsSync(dossier)).toBe(false)

  mkdirSync(dossier)
  expect(await cloner()).toMatchObject({ reussi: false })
  expect(readdirSync(dossier)).toEqual([])
})
