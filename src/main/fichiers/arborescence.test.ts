import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  cheminDansLeProjet,
  enregistrerFichier,
  lireFichier,
  listerDossier,
  trierTrouves
} from './arborescence'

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
    expect(await lireFichier(projet, 'a.txt', sansImage)).toMatchObject({
      type: 'texte',
      texte: 'bonjour',
      tronque: false,
      refus: null
    })
    expect((await lireFichier(projet, 'binaire.bin', sansImage)).type).toBe('illisible')
  })

  it('enregistre sans changer la forme du fichier, sauf s’il a changé entre-temps', async () => {
    const chemin = join(projet, 'src', 'b.txt')
    writeFileSync(chemin, '\uFEFFun\r\ndeux\r\n')
    const lu = await lireFichier(projet, 'src/b.txt', sansImage)
    if (lu.type !== 'texte') throw new Error('texte attendu')
    expect(lu.texte).toBe('un\ndeux\n')
    const version = await enregistrerFichier(projet, 'src/b.txt', 'un\nété\n', lu.version)
    expect(readFileSync(chemin, 'utf8')).toBe('\uFEFFun\r\nété\r\n')

    writeFileSync(chemin, 'agent')
    expect(await enregistrerFichier(projet, 'src/b.txt', 'moi', version)).toBeNull()
    expect(readFileSync(chemin, 'utf8')).toBe('agent')
    expect(await enregistrerFichier(projet, 'src/b.txt', 'moi', null)).not.toBeNull()
    expect(readFileSync(chemin, 'utf8')).toBe('moi')
  })

  it('n’écrit ni hors du projet, ni dans un fichier qu’il abîmerait', async () => {
    const dehors = '../projet-voisin/secret.txt'
    await expect(enregistrerFichier(projet, dehors, 'x', null)).rejects.toThrow('dans le projet')
    await expect(enregistrerFichier(projet, 'lien/secret.txt', 'x', null)).rejects.toThrow(
      'dans le projet'
    )
    await expect(enregistrerFichier(projet, 'binaire.bin', 'x', null)).rejects.toThrow('se modifie')
    // « é » en Windows-1252, puis des fins de ligne mélangées.
    for (const contenu of [Buffer.from([0x65, 0xe9]), Buffer.from('a\r\nb\nc')]) {
      writeFileSync(join(projet, 'src', 'c.txt'), contenu)
      await expect(enregistrerFichier(projet, 'src/c.txt', 'x', null)).rejects.toThrow('fichier')
      expect(readFileSync(join(projet, 'src', 'c.txt'))).toEqual(contenu)
    }
  })

  it('place le nom du fichier avant le reste du chemin', () => {
    const chemins = ['fil/README.md', 'src/LigneFil.tsx', 'src/fil.ts', 'autre.ts']
    expect(trierTrouves(chemins, 'FIL')).toEqual({
      chemins: ['src/fil.ts', 'src/LigneFil.tsx', 'fil/README.md'],
      incomplet: false
    })
  })
})
