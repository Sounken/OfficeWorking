import { describe, expect, it } from 'vitest'
import type { Quota } from './contrat'
import {
  partCinqHeures,
  seuilAlerteValide,
  seuilAtteint,
  seuilFranchi
} from './alerte-consommation'

const quota = (cle: string, pourcentage: number): Quota => ({
  cle,
  libelle: cle,
  pourcentage,
  remiseAZero: null
})

describe('partCinqHeures', () => {
  it('lit la fenêtre des 5 heures, pas les autres', () => {
    expect(partCinqHeures([quota('seven_day', 90), quota('five_hour', 42)])).toBe(42)
  })
  it("rend null quand Claude Code n'a pas communiqué la fenêtre", () => {
    expect(partCinqHeures([quota('seven_day', 90)])).toBeNull()
    expect(partCinqHeures([])).toBeNull()
  })
})

describe('seuilAtteint', () => {
  it('est vrai à partir du seuil, seuil compris', () => {
    expect(seuilAtteint(79, true, 80)).toBe(false)
    expect(seuilAtteint(80, true, 80)).toBe(true)
    expect(seuilAtteint(100, true, 80)).toBe(true)
  })
  it('ne dit rien sans mesure', () => {
    expect(seuilAtteint(null, true, 80)).toBe(false)
  })
  it('ne dit rien une fois désactivée', () => {
    expect(seuilAtteint(100, false, 80)).toBe(false)
  })
})

describe('seuilFranchi', () => {
  it('prévient au passage du seuil', () => {
    expect(seuilFranchi(70, 85, true, 80)).toBe(true)
  })
  it('prévient quand la part précédente était inconnue', () => {
    expect(seuilFranchi(null, 85, true, 80)).toBe(true)
  })
  it('ne prévient pas deux fois tant que la part reste au-dessus', () => {
    expect(seuilFranchi(85, 90, true, 80)).toBe(false)
  })
  it('ne prévient pas sous le seuil', () => {
    expect(seuilFranchi(40, 60, true, 80)).toBe(false)
  })
  it('prévient de nouveau après une remise à zéro de la fenêtre', () => {
    expect(seuilFranchi(95, 5, true, 80)).toBe(false)
    expect(seuilFranchi(5, 82, true, 80)).toBe(true)
  })
  it('ne prévient pas quand elle est désactivée', () => {
    expect(seuilFranchi(10, 99, false, 80)).toBe(false)
  })
})

describe('seuilAlerteValide', () => {
  it('accepte un entier entre 10 et 100', () => {
    expect(seuilAlerteValide(10)).toBe(true)
    expect(seuilAlerteValide(80)).toBe(true)
    expect(seuilAlerteValide(100)).toBe(true)
  })
  it('refuse le reste', () => {
    expect(seuilAlerteValide(9)).toBe(false)
    expect(seuilAlerteValide(101)).toBe(false)
    expect(seuilAlerteValide(80.5)).toBe(false)
    expect(seuilAlerteValide(Number.NaN)).toBe(false)
  })
})
