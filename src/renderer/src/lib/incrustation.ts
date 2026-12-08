// Coin où se range l'incrustation du bureau et sa largeur, retenus d'une ouverture de
// l'application à l'autre : contrairement au brouillon d'un fil, ce sont des préférences
// durables.
const cle = 'incrustation:coin'
const cleLargeur = 'incrustation:largeur'

export const COINS = ['haut-gauche', 'haut-droite', 'bas-gauche', 'bas-droite'] as const
export type Coin = (typeof COINS)[number]

/** Le coin d'où part l'incrustation tant qu'elle n'a pas été déplacée. */
export const COIN_PAR_DEFAUT: Coin = 'haut-droite'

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

// ---------- Taille ----------

/** Par défaut, de quoi reconnaître les personnages sans trop resserrer la page à côté. Une
 *  largeur déjà retenue (`lireLargeur`) l'emporte. */
export const LARGEUR_PAR_DEFAUT_PX = 320
/** En deçà, les personnages ne se distinguent plus. */
export const LARGEUR_MINIMALE_PX = 240
/** Part de la fenêtre, en largeur comme en hauteur, que l'incrustation peut occuper : au-delà,
 *  elle prendrait le pas sur la page qu'elle accompagne. */
export const PART_MAXIMALE_FENETRE = 0.5
/** Ouverte, l'incrustation a sa colonne à côté du contenu, qui se resserre au lieu d'être
 *  couvert. Ce qui reste à côté d'elle : la colonne de navigation (288 px, voir la coquille),
 *  une largeur de contenu encore lisible et les marges autour de l'aperçu. */
export const LARGEUR_COLONNE_GAUCHE_PX = 288
export const LARGEUR_CONTENU_MINIMALE_PX = 560
export const MARGES_APERCU_PX = 24
const RESERVE_HORS_APERCU_PX =
  LARGEUR_COLONNE_GAUCHE_PX + LARGEUR_CONTENU_MINIMALE_PX + MARGES_APERCU_PX
/** Ce que gagne ou perd la largeur à chaque flèche du clavier. */
export const PAS_LARGEUR_PX = 40

/** Variable CSS de la racine : hauteur des bandeaux en haut du contenu (px), écrite par la
 *  coquille. L'aperçu se pose dessous et en tient compte dans sa taille. */
export const VARIABLE_HAUTEUR_BANDEAUX = '--hauteur-bandeaux'

export interface Zone {
  largeur: number
  hauteur: number
}

/** La plus grande largeur permise dans la zone (la fenêtre moins les bandeaux du haut), pour
 *  une proportion largeur / hauteur : la moitié de la fenêtre au plus, et jamais de quoi
 *  serrer le contenu sous sa largeur minimale. */
export function largeurMaximale(zone: Zone, proportion: number): number {
  const parLaFenetre = Math.min(zone.largeur, zone.hauteur * proportion) * PART_MAXIMALE_FENETRE
  const aCoteDuContenu = zone.largeur - RESERVE_HORS_APERCU_PX
  return Math.max(0, Math.floor(Math.min(parLaFenetre, aCoteDuContenu)))
}

/** Assez de place pour l'aperçu à sa largeur minimale ? Sinon il s'efface jusqu'à ce que la
 *  fenêtre s'élargisse, plutôt que de couvrir le contenu ou de le serrer. */
export function apercuTient(zone: Zone, proportion: number): boolean {
  return largeurMaximale(zone, proportion) >= LARGEUR_MINIMALE_PX
}

/** La largeur réservée à côté du contenu pour un aperçu de cette largeur : l'aperçu et ses
 *  marges (à droite, la marge du contenu sert déjà d'un côté). */
export function largeurReservee(largeur: number, coin: Coin): number {
  return largeur + (coin.endsWith('gauche') ? 16 : 8)
}

/** La largeur ramenée dans ses bornes, au pixel entier. Dans une zone trop petite pour la
 *  largeur minimale, le maximum l'emporte (l'aperçu ne s'affiche alors pas : `apercuTient`). */
export function bornerLargeur(largeur: number, zone: Zone, proportion: number): number {
  const maximum = largeurMaximale(zone, proportion)
  return Math.min(maximum, Math.max(LARGEUR_MINIMALE_PX, Math.round(largeur)))
}

/** La largeur après une flèche du clavier : `1` agrandit, `-1` réduit. */
export function largeurApresPas(
  largeur: number,
  sens: 1 | -1,
  zone: Zone,
  proportion: number
): number {
  return bornerLargeur(largeur + sens * PAS_LARGEUR_PX, zone, proportion)
}

/** La largeur quand on tire la poignée, posée dans l'angle opposé au coin de rangement : ce
 *  coin reste fixe, et s'en éloigner agrandit. Le déplacement du pointeur est projeté sur la
 *  diagonale de l'incrustation, pour garder ses proportions quel que soit le geste. */
export function largeurTiree(
  depart: number,
  deplacement: { x: number; y: number },
  coin: Coin,
  zone: Zone,
  proportion: number
): number {
  const versLExterieurX = coin.endsWith('droite') ? -deplacement.x : deplacement.x
  const versLExterieurY = coin.startsWith('bas') ? -deplacement.y : deplacement.y
  // Agrandir la largeur de 1 déplace l'angle de (1, 1 / proportion) : projection sur ce vecteur.
  const gain =
    (versLExterieurX + versLExterieurY / proportion) / (1 + 1 / (proportion * proportion))
  return bornerLargeur(depart + gain, zone, proportion)
}

export function lireLargeur(): number {
  const valeur = Number(localStorage.getItem(cleLargeur))
  return Number.isFinite(valeur) && valeur > 0 ? valeur : LARGEUR_PAR_DEFAUT_PX
}

export function ecrireLargeur(largeur: number): void {
  localStorage.setItem(cleLargeur, String(largeur))
}
