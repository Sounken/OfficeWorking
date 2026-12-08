import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { lireJson, lireJsonTolerant } from './json'

let dossier: string
beforeEach(() => {
  dossier = mkdtempSync(join(tmpdir(), 'ow-json-'))
})
afterEach(() => rmSync(dossier, { recursive: true, force: true }))

describe('lecture des fichiers JSON', () => {
  it('tolère la marque d’ordre des octets', () => {
    const chemin = join(dossier, 'reglages.json')
    writeFileSync(chemin, '﻿{"theme":"sombre"}', 'utf8')
    expect(lireJson(chemin, {})).toEqual({ theme: 'sombre' })
  })

  it('rend la valeur par défaut d’un fichier absent', () => {
    expect(lireJson(join(dossier, 'absent.json'), { a: 1 })).toEqual({ a: 1 })
  })
})

describe('lecture tolérante', () => {
  it('garde un fichier illisible à côté et rend la valeur par défaut', () => {
    const chemin = join(dossier, 'reglages.json')
    writeFileSync(chemin, '{ pas du json', 'utf8')
    const lecture = lireJsonTolerant(chemin, { theme: 'systeme' })
    expect(lecture.valeur).toEqual({ theme: 'systeme' })
    expect(lecture.misDeCote).toBe(`${chemin}.illisible`)
    expect(readFileSync(`${chemin}.illisible`, 'utf8')).toBe('{ pas du json')
    expect(existsSync(chemin)).toBe(false)
  })

  it('n’écrase jamais une copie illisible précédente', () => {
    const chemin = join(dossier, 'reglages.json')
    writeFileSync(`${chemin}.illisible`, 'ancienne', 'utf8')
    writeFileSync(chemin, 'nouvelle', 'utf8')
    const lecture = lireJsonTolerant(chemin, {})
    expect(lecture.misDeCote).toBe(`${chemin}.illisible-2`)
    expect(readFileSync(`${chemin}.illisible`, 'utf8')).toBe('ancienne')
    expect(readFileSync(`${chemin}.illisible-2`, 'utf8')).toBe('nouvelle')
  })

  it('lit normalement un fichier valable, marque d’ordre des octets comprise', () => {
    const chemin = join(dossier, 'reglages.json')
    writeFileSync(chemin, '﻿{"a":2}', 'utf8')
    expect(lireJsonTolerant(chemin, {})).toEqual({ valeur: { a: 2 }, misDeCote: null })
  })
})
