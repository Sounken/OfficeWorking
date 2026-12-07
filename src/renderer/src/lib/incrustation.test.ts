import { describe, expect, it } from 'vitest'
import { coinLePlusProche } from './incrustation'

const zone = { largeur: 1440, hauteur: 900 }

describe('coinLePlusProche', () => {
  it('range chaque quart de la zone dans son coin', () => {
    expect(coinLePlusProche({ x: 100, y: 100 }, zone)).toBe('haut-gauche')
    expect(coinLePlusProche({ x: 1300, y: 100 }, zone)).toBe('haut-droite')
    expect(coinLePlusProche({ x: 100, y: 800 }, zone)).toBe('bas-gauche')
    expect(coinLePlusProche({ x: 1300, y: 800 }, zone)).toBe('bas-droite')
  })

  it('choisit le bas et la droite sur les lignes médianes', () => {
    expect(coinLePlusProche({ x: 720, y: 450 }, zone)).toBe('bas-droite')
  })

  it('range un point sorti de la zone dans le coin de son côté', () => {
    expect(coinLePlusProche({ x: -50, y: -50 }, zone)).toBe('haut-gauche')
    expect(coinLePlusProche({ x: 2000, y: 1200 }, zone)).toBe('bas-droite')
  })
})
