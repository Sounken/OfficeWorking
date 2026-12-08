import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { lireImage, TAILLE_MAX_IMAGE, typeSelonSignature } from './image'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
const WEBP = Buffer.from('RIFF\0\0\0\0WEBP', 'latin1')

let racine: string
let donnees: string
const dossier = (): { chemin: string; appData: string; home: string } => ({
  chemin: donnees,
  appData: racine,
  home: racine
})

beforeAll(() => {
  racine = mkdtempSync(join(tmpdir(), 'ow-images-'))
  donnees = join(racine, 'OfficeWorking')
  mkdirSync(donnees)
  writeFileSync(join(racine, 'ok.png'), PNG)
  writeFileSync(join(racine, 'faux.png'), 'pas une image')
  writeFileSync(join(racine, 'texte.txt'), PNG)
  writeFileSync(join(racine, 'gros.png'), Buffer.concat([PNG, Buffer.alloc(TAILLE_MAX_IMAGE)]))
  writeFileSync(join(donnees, 'secret.png'), PNG)
  mkdirSync(join(racine, 'dossier.png'))
})

afterAll(() => rmSync(racine, { recursive: true, force: true }))

describe('signature d’image', () => {
  it('reconnaît les quatre formats', () => {
    expect(typeSelonSignature(PNG)).toBe('image/png')
    expect(typeSelonSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
    expect(typeSelonSignature(Buffer.from('GIF89a'))).toBe('image/gif')
    expect(typeSelonSignature(WEBP)).toBe('image/webp')
  })

  it('refuse un RIFF qui n’est pas du WebP', () => {
    expect(typeSelonSignature(Buffer.from('RIFF\0\0\0\0WAVE', 'latin1'))).toBeNull()
  })
})

describe('lecture d’une image citée', () => {
  it('rend une URL data: pour une vraie image', async () => {
    const r = await lireImage(join(racine, 'ok.png'), dossier())
    expect(r).toEqual({ reussi: true, adresse: `data:image/png;base64,${PNG.toString('base64')}` })
  })

  it('refuse un chemin relatif', async () => {
    const r = await lireImage('captures\\ok.png', dossier())
    expect(r.reussi).toBe(false)
  })

  it('refuse une extension qui n’est pas une image', async () => {
    const r = await lireImage(join(racine, 'texte.txt'), dossier())
    expect(r).toMatchObject({ reussi: false, message: expect.stringContaining('pas une image') })
  })

  it('dit que l’image est introuvable', async () => {
    const r = await lireImage(join(racine, 'absente.png'), dossier())
    expect(r).toMatchObject({ reussi: false, message: expect.stringContaining('introuvable') })
  })

  it('refuse un dossier nommé comme une image', async () => {
    const r = await lireImage(join(racine, 'dossier.png'), dossier())
    expect(r.reussi).toBe(false)
  })

  it('refuse un contenu qui ne commence pas par une signature d’image', async () => {
    const r = await lireImage(join(racine, 'faux.png'), dossier())
    expect(r).toMatchObject({ reussi: false, message: expect.stringContaining('contenu') })
  })

  it('refuse au-delà de 20 Mo', async () => {
    const r = await lireImage(join(racine, 'gros.png'), dossier())
    expect(r).toMatchObject({ reussi: false, message: expect.stringContaining('20 Mo') })
  })

  it('refuse le dossier de données de l’application', async () => {
    const r = await lireImage(join(donnees, 'secret.png'), dossier())
    expect(r).toMatchObject({ reussi: false, message: expect.stringContaining('données') })
  })
})
