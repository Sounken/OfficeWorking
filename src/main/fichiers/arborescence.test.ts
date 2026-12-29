import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { cheminDansLeProjet, lireFichier, listerDossier, trierTrouves } from './arborescence'

let base = ''
let projet = ''
const sansImage = async (): Promise<never> => {
  throw new Error('aucune image attendue')
}

beforeAll(() => {
  base = mkdtempSync(join(tmpdir(), 'ow-fichiers-'))
  projet = join(base, 'projet')
  mkdirSync(join(projet, 'src'), { recursive: true })
  mkdirSync(join(projet, '.git'))
  mkdirSync(join(base, 'projet-voisin'))
  writeFileSync(join(base, 'projet-voisin', 'secret.txt'), 'secret')
  writeFileSync(join(projet, 'a.txt'), 'bonjour')
  writeFileSync(join(projet, 'binaire.bin'), Buffer.from([1, 0, 2]))
  symlinkSync(join(base, 'projet-voisin'), join(projet, 'lien'), 'junction')
})
afterAll(() => rmSync(base, { recursive: true, force: true }))

describe('fichiers du projet', () => {
  it('refuse de sortir du projet, par le chemin comme par un lien', async () => {
    const chemins = [
      '..',
      '../projet-voisin/secret.txt',
      join(base, 'projet-voisin', 'secret.txt'),
      'lien/secret.txt',
      'lien'
    ]
    for (const chemin of chemins) {
      await expect(cheminDansLeProjet(projet, chemin)).rejects.toThrow("n'est pas dans le projet")
    }
  })

  it("liste les dossiers d'abord, sans celui de Git", async () => {
    const noms = (await listerDossier(projet, '')).map(({ nom }) => nom)
    expect(noms).toEqual(['lien', 'src', 'a.txt', 'binaire.bin'])
  })

  it('lit un texte et reconnaît un binaire', async () => {
    expect(await lireFichier(projet, 'a.txt', sansImage)).toEqual({
      type: 'texte',
      texte: 'bonjour',
      tronque: false
    })
    expect((await lireFichier(projet, 'binaire.bin', sansImage)).type).toBe('illisible')
  })

  it('place le nom du fichier avant le reste du chemin', () => {
    const chemins = ['fil/README.md', 'src/LigneFil.tsx', 'src/fil.ts', 'autre.ts']
    expect(trierTrouves(chemins, 'FIL')).toEqual({
      chemins: ['src/fil.ts', 'src/LigneFil.tsx', 'fil/README.md'],
      incomplet: false
    })
  })
})
