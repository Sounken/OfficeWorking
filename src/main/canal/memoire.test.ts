import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BANQUE_CANAL, creerBanqueCanal, type MemoireCanal } from '@shared/phrases-canal'
import { creerEnregistreurMemoire, lireMemoire, nettoyerMemoire } from './memoire'

let dossier: string
let fichier: string

beforeEach(() => {
  dossier = mkdtempSync(join(tmpdir(), 'canal-memoire-'))
  fichier = join(dossier, 'canal-memoire.json')
})

afterEach(() => {
  rmSync(dossier, { recursive: true, force: true })
  vi.restoreAllMocks()
})

/** Un lancement : la mémoire relue, une banque qui l'enregistre à chaque phrase. */
function lancement(projets: string[]): {
  dire: (projet: string) => string
  fermer: () => Promise<void>
} {
  const enregistreur = creerEnregistreurMemoire(fichier)
  const banque = creerBanqueCanal({
    aleatoire: () => 0,
    recents: lireMemoire(fichier, new Set(projets)),
    apresTirage: (etat) => enregistreur.enregistrer(etat)
  })
  return {
    dire: (projet) => banque.dire(projet, 'mission_recue', {}, 'dev') ?? '',
    fermer: () => enregistreur.attendre()
  }
}

describe('mémoire du canal d’un lancement à l’autre', () => {
  it('ne redit pas après redémarrage une phrase dite avant', async () => {
    const avant = lancement(['p'])
    const dites = [avant.dire('p'), avant.dire('p'), avant.dire('p')]
    await avant.fermer()

    const apres = lancement(['p'])
    const suivantes = Array.from({ length: 5 }, () => apres.dire('p'))
    for (const phrase of suivantes) expect(dites).not.toContain(phrase)
  })

  it('plafonne le fichier à dix phrases par situation', async () => {
    const lance = lancement(['p'])
    for (let i = 0; i < 40; i += 1) lance.dire('p')
    await lance.fermer()
    const lu = JSON.parse(readFileSync(fichier, 'utf8')) as MemoireCanal
    expect(lu.p?.mission_recue).toHaveLength(10)
  })

  it('retire les projets disparus à la lecture', async () => {
    const avant = lancement(['p', 'parti'])
    avant.dire('p')
    avant.dire('parti')
    await avant.fermer()
    expect(Object.keys(lireMemoire(fichier, new Set(['p'])))).toEqual(['p'])
  })

  it('n’écrit que le dernier état quand les phrases s’enchaînent, sans fichier provisoire', async () => {
    const lance = lancement(['p'])
    for (let i = 0; i < 5; i += 1) lance.dire('p')
    await lance.fermer()
    const lu = JSON.parse(readFileSync(fichier, 'utf8')) as MemoireCanal
    expect(lu.p?.mission_recue).toHaveLength(5)
    expect(readdirSync(dossier)).toEqual(['canal-memoire.json'])
  })
})

describe('lecture tolérante', () => {
  it('repart vide d’un fichier absent', () => {
    expect(lireMemoire(fichier, null)).toEqual({})
  })

  it('met de côté un fichier illisible et repart vide', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    writeFileSync(fichier, '{ pas du json', 'utf8')
    expect(lireMemoire(fichier, null)).toEqual({})
    expect(existsSync(`${fichier}.illisible`)).toBe(true)
  })

  it('ne garde que ce qui a la bonne forme, plafonné', () => {
    const longue = Array.from({ length: 30 }, (_, i) => `phrase ${i}`)
    const propre = nettoyerMemoire(
      {
        p: { mission_recue: [...longue, 3, null], inconnue: ['x'], accord_attendu: 'x' },
        q: 'rien',
        r: { mission_livree: [] }
      },
      null
    )
    expect(propre).toEqual({ p: { mission_recue: longue.slice(-10) } })
    expect(nettoyerMemoire([1, 2], null)).toEqual({})
    expect(nettoyerMemoire(null, null)).toEqual({})
  })

  it('plafonne à dix phrases, ou moins si la situation en a peu', () => {
    const longue = Array.from({ length: 60 }, (_, i) => `phrase ${i}`)
    const propre = nettoyerMemoire({ p: { question_repondue: longue } }, null)
    expect(propre.p?.question_repondue).toHaveLength(
      Math.min(10, BANQUE_CANAL.question_repondue.length - 1)
    )
  })
})
