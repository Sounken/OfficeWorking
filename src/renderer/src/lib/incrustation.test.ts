import { describe, expect, it } from 'vitest'
import {
  LARGEUR_MINIMALE_PX,
  PAS_LARGEUR_PX,
  apercuTient,
  bornerLargeur,
  coinLePlusProche,
  largeurApresPas,
  largeurMaximale,
  largeurReservee,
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

  it('laisse à côté d’elle la navigation et un contenu lisible', () => {
    // 1440 - 288 (navigation) - 560 (contenu) - 24 (marges)
    expect(largeurMaximale(zone, proportion)).toBe(568)
    expect(bornerLargeur(2000, zone, proportion)).toBe(568)
  })

  it('ne prend pas plus de la moitié de la fenêtre', () => {
    const large = { largeur: 2560, hauteur: 1400 }
    expect(largeurMaximale(large, proportion)).toBe(1280)
  })

  it('ni plus de la moitié de sa hauteur, une fois la proportion appliquée', () => {
    const basse = { largeur: 1440, hauteur: 250 }
    expect(bornerLargeur(700, basse, proportion)).toBe(250)
  })

  it('réduit la largeur quand la fenêtre rétrécit', () => {
    expect(bornerLargeur(700, { largeur: 1300, hauteur: 700 }, proportion)).toBe(428)
  })
})

describe('apercuTient', () => {
  it('montre l’aperçu tant qu’il tient à sa largeur minimale à côté du contenu', () => {
    expect(apercuTient(zone, proportion)).toBe(true)
    expect(apercuTient({ largeur: 1112, hauteur: 700 }, proportion)).toBe(true)
  })

  it('l’efface dans une fenêtre trop étroite plutôt que de couvrir le contenu', () => {
    expect(apercuTient({ largeur: 1100, hauteur: 700 }, proportion)).toBe(false)
    expect(largeurMaximale({ largeur: 300, hauteur: 200 }, proportion)).toBe(0)
  })
})

describe('largeurReservee', () => {
  it('ajoute les marges de l’aperçu, plus larges à gauche où rien ne les fournit', () => {
    expect(largeurReservee(400, 'haut-droite')).toBe(408)
    expect(largeurReservee(400, 'bas-gauche')).toBe(416)
  })
})

describe('largeurApresPas', () => {
  it('agrandit ou réduit d’un pas', () => {
    expect(largeurApresPas(400, 1, zone, proportion)).toBe(400 + PAS_LARGEUR_PX)
    expect(largeurApresPas(400, -1, zone, proportion)).toBe(400 - PAS_LARGEUR_PX)
  })

  it('s’arrête aux bornes', () => {
    expect(largeurApresPas(LARGEUR_MINIMALE_PX, -1, zone, proportion)).toBe(LARGEUR_MINIMALE_PX)
    expect(largeurApresPas(560, 1, zone, proportion)).toBe(568)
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
    expect(largeurTiree(400, { x: -2000, y: -2000 }, 'bas-droite', zone, proportion)).toBe(568)
    expect(largeurTiree(400, { x: 2000, y: 2000 }, 'bas-droite', zone, proportion)).toBe(
      LARGEUR_MINIMALE_PX
    )
  })
})
