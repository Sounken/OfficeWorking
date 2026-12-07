// Coin où se range l'incrustation du bureau, retenu d'une ouverture de l'application à
// l'autre : contrairement au brouillon d'un fil, c'est une préférence durable.
const cle = 'incrustation:coin'

export const COINS = ['haut-gauche', 'haut-droite', 'bas-gauche', 'bas-droite'] as const
export type Coin = (typeof COINS)[number]

/** Le coin d'où part l'incrustation tant qu'elle n'a pas été déplacée. */
export const COIN_PAR_DEFAUT: Coin = 'bas-droite'

/** Le coin le plus proche d'un point de la zone : celui du quart où il se trouve. */
export function coinLePlusProche(
  point: { x: number; y: number },
  zone: { largeur: number; hauteur: number }
): Coin {
  const vertical = point.y < zone.hauteur / 2 ? 'haut' : 'bas'
  const horizontal = point.x < zone.largeur / 2 ? 'gauche' : 'droite'
  return `${vertical}-${horizontal}`
}

function estCoin(valeur: string | null): valeur is Coin {
  return COINS.some((coin) => coin === valeur)
}

export function lireCoin(): Coin {
  const valeur = localStorage.getItem(cle)
  return estCoin(valeur) ? valeur : COIN_PAR_DEFAUT
}

export function ecrireCoin(coin: Coin): void {
  localStorage.setItem(cle, coin)
}
