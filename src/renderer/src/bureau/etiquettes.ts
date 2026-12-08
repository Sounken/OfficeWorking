// Les prénoms sous les personnages ne doivent pas se recouvrir quand plusieurs agents se tiennent
// côte à côte (la cuisine à midi, un attroupement) : chaque étiquette descend d'un cran si sa
// place est prise, et s'efface s'il n'en reste aucune. Fonction pure, en pixels CSS : une dizaine
// d'étiquettes, quelques dizaines de comparaisons, recalculées seulement quand quelqu'un bouge.

/** Hauteur d'une étiquette (texte, marge et bordure), et pas d'un cran vers le bas. */
export const HAUTEUR_ETIQUETTE = 18
/** Descente d'une étiquette posée sur une place collée à une autre (`etiquetteDecalee`). */
export const DESCENTE_BASSE = 18
/** Crans essayés avant d'effacer l'étiquette : au-delà, elle s'éloigne trop du personnage. */
const CRANS = 2
/** Écart minimal entre deux étiquettes voisines. */
const MARGE = 2

export interface EtiquetteAPlacer {
  id: string
  /** Ancre du personnage, en pixels du dessin (milieu, haut de la tête). */
  x: number
  y: number
  /** Le prénom part déjà d'un cran plus bas (place collée à une autre). */
  basse: boolean
  /** Largeur estimée de l'étiquette, en pixels CSS. */
  largeur: number
  /** Un personnage arrêté garde sa place : celui qui marche s'écarte. */
  immobile: boolean
}

/** Largeur estimée d'une étiquette : pastille, marges et une moyenne de 6 px par lettre à 11 px.
 *  Pas de mesure dans la page : elle forcerait une mise en page à chaque image. */
export function largeurEtiquette(nom: string): number {
  return 22 + 6 * nom.length
}

/** Descente de chaque étiquette sous la position normale, en pixels CSS, ou `null` quand elle
 *  s'efface. `k` : pixels CSS par pixel du dessin. Les immobiles d'abord, puis dans l'ordre
 *  donné : le résultat est stable d'une image à l'autre. */
export function placerEtiquettes(
  etiquettes: readonly EtiquetteAPlacer[],
  k: number
): Map<string, number | null> {
  const ordre = [...etiquettes].sort((a, b) => Number(b.immobile) - Number(a.immobile))
  const posees: { gauche: number; droite: number; haut: number }[] = []
  const resultat = new Map<string, number | null>()
  for (const e of ordre) {
    const centre = e.x * k
    const gauche = centre - e.largeur / 2
    const droite = centre + e.largeur / 2
    const base = (e.y + 21) * k + (e.basse ? DESCENTE_BASSE : 0)
    let descente: number | null = null
    for (let cran = 0; cran < CRANS; cran++) {
      const haut = base + cran * HAUTEUR_ETIQUETTE
      const libre = posees.every(
        (r) =>
          droite + MARGE <= r.gauche ||
          r.droite + MARGE <= gauche ||
          haut + HAUTEUR_ETIQUETTE <= r.haut ||
          r.haut + HAUTEUR_ETIQUETTE <= haut
      )
      if (!libre) continue
      posees.push({ gauche, droite, haut })
      descente = (e.basse ? DESCENTE_BASSE : 0) + cran * HAUTEUR_ETIQUETTE
      break
    }
    resultat.set(e.id, descente)
  }
  return resultat
}
