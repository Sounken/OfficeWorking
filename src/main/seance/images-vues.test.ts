import { existsSync, mkdtempSync, rmSync, utimesSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import {
  effacerLesImages,
  effacerLesVieillesImages,
  garderLesImages,
  imagesDuResultat
} from './images-vues'

const temporaire = mkdtempSync(join(tmpdir(), 'images-vues-'))
vi.mock('electron', () => ({ app: { getPath: () => temporaire } }))
afterAll(() => rmSync(temporaire, { recursive: true }))

const image = (media_type: string): object => ({
  type: 'image',
  source: { type: 'base64', media_type, data: 'AAAA' }
})

describe("images d'un résultat d'outil", () => {
  it('garde les images, pas le texte ni un type que la fenêtre ne montre pas', () => {
    expect(
      imagesDuResultat([
        { type: 'text', text: 'Image de la page' },
        image('image/jpeg'),
        image('image/svg+xml')
      ])
    ).toEqual([{ extension: 'jpg', donnees: 'AAAA' }])
  })

  it('ne trouve rien dans un résultat en texte ou absent', () => {
    expect(imagesDuResultat('contenu du fichier')).toEqual([])
    expect(imagesDuResultat(undefined)).toEqual([])
  })

  it("efface les copies de plus de sept jours, et celles d'un fil supprimé", () => {
    const [ancienne] = garderLesImages('ancienne', [image('image/png')])
    const [duFil] = garderLesImages('../du-fil', [image('image/png')])
    const [autre] = garderLesImages('autre', [image('image/png')])
    const ilYAHuitJours = Date.now() / 1000 - 8 * 24 * 60 * 60
    utimesSync(ancienne, ilYAHuitJours, ilYAHuitJours)

    effacerLesVieillesImages()
    effacerLesImages([duFil])

    expect([ancienne, duFil, autre].map((chemin) => existsSync(chemin))).toEqual([
      false,
      false,
      true
    ])
  })
})
