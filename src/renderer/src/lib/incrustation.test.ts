import { describe, expect, it } from 'vitest'
import {
  LARGEUR_MINIMALE_PX,
  PAS_LARGEUR_PX,
  bornerLargeur,
  coinLePlusProche,
  largeurApresPas,
  largeurMaximale,
  largeurTiree
} from './incrustation'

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

// Un plan deux fois plus large que haut.
const proportion = 2

describe('bornerLargeur', () => {
  it('garde une largeur déjà dans les bornes, au pixel entier', () => {
    expect(bornerLargeur(400, zone, proportion)).toBe(400)
    expect(bornerLargeur(400.6, zone, proportion)).toBe(401)
  })

  it('ne descend pas sous la largeur minimale', () => {
    expect(bornerLargeur(100, zone, proportion)).toBe(LARGEUR_MINIMALE_PX)
  })

  it('ne couvre pas plus de la moitié de la largeur de la fenêtre', () => {
    expect(largeurMaximale(zone, proportion)).toBe(720)
    expect(bornerLargeur(2000, zone, proportion)).toBe(720)
  })

  it('ni plus de la moitié de sa hauteur, une fois la proportion appliquée', () => {
    const basse = { largeur: 1440, hauteur: 500 }
    expect(bornerLargeur(700, basse, proportion)).toBe(500)
  })

  it('réduit la largeur quand la fenêtre rétrécit', () => {
    expect(bornerLargeur(700, { largeur: 1100, hauteur: 700 }, proportion)).toBe(550)
  })

  it('préfère ne pas déborder dans une zone plus petite que le minimum', () => {
    expect(bornerLargeur(400, { largeur: 300, hauteur: 200 }, proportion)).toBe(150)
  })
})

describe('largeurApresPas', () => {
  it('agrandit ou réduit d’un pas', () => {
    expect(largeurApresPas(400, 1, zone, proportion)).toBe(400 + PAS_LARGEUR_PX)
    expect(largeurApresPas(400, -1, zone, proportion)).toBe(400 - PAS_LARGEUR_PX)
  })

  it('s’arrête aux bornes', () => {
    expect(largeurApresPas(LARGEUR_MINIMALE_PX, -1, zone, proportion)).toBe(LARGEUR_MINIMALE_PX)
    expect(largeurApresPas(700, 1, zone, proportion)).toBe(720)
  })
})

describe('largeurTiree', () => {
  it('agrandit quand la poignée s’éloigne du coin de rangement', () => {
    // Rangée en bas à droite, la poignée est en haut à gauche : on tire vers le haut à gauche.
    expect(largeurTiree(400, { x: -40, y: -20 }, 'bas-droite', zone, proportion)).toBe(440)
    expect(largeurTiree(400, { x: 40, y: 20 }, 'haut-gauche', zone, proportion)).toBe(440)
    expect(largeurTiree(400, { x: 40, y: -20 }, 'bas-gauche', zone, proportion)).toBe(440)
  })

  it('réduit quand la poignée revient vers le coin de rangement', () => {
    expect(largeurTiree(400, { x: 40, y: 20 }, 'bas-droite', zone, proportion)).toBe(360)
  })

  it('suit aussi un geste dans un seul axe', () => {
    expect(largeurTiree(400, { x: -50, y: 0 }, 'bas-droite', zone, proportion)).toBe(440)
    expect(largeurTiree(400, { x: 0, y: -50 }, 'bas-droite', zone, proportion)).toBe(420)
  })

  it('reste dans les bornes', () => {
    expect(largeurTiree(400, { x: -2000, y: -2000 }, 'bas-droite', zone, proportion)).toBe(720)
    expect(largeurTiree(400, { x: 2000, y: 2000 }, 'bas-droite', zone, proportion)).toBe(
      LARGEUR_MINIMALE_PX
    )
  })
})
