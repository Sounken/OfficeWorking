import { describe, expect, it } from 'vitest'
import {
  DESCENTE_BASSE,
  HAUTEUR_ETIQUETTE,
  largeurEtiquette,
  placerEtiquettes,
  type EtiquetteAPlacer
} from './etiquettes'

const K = 2

function etiquette(
  id: string,
  x: number,
  y: number,
  extra: Partial<EtiquetteAPlacer> = {}
): EtiquetteAPlacer {
  return { id, x, y, basse: false, largeur: largeurEtiquette(id), immobile: true, ...extra }
}

/** Rectangles des étiquettes affichées, en pixels CSS. */
function rectangles(
  etiquettes: readonly EtiquetteAPlacer[],
  descentes: Map<string, number | null>
): { gauche: number; droite: number; haut: number }[] {
  return etiquettes.flatMap((e) => {
    const d = descentes.get(e.id)
    if (d === null || d === undefined) return []
    return [
      { gauche: e.x * K - e.largeur / 2, droite: e.x * K + e.largeur / 2, haut: (e.y + 21) * K + d }
    ]
  })
}

describe('étiquettes des prénoms', () => {
  it('laisse en place des étiquettes éloignées', () => {
    const e = [etiquette('Jim', 10, 10), etiquette('Pam', 200, 10)]
    const d = placerEtiquettes(e, K)
    expect(d.get('Jim')).toBe(0)
    expect(d.get('Pam')).toBe(0)
  })

  it('garde la descente d’une place collée à une autre', () => {
    const d = placerEtiquettes([etiquette('Jim', 10, 10, { basse: true })], K)
    expect(d.get('Jim')).toBe(DESCENTE_BASSE)
  })

  it('ne laisse jamais deux prénoms affichés se recouvrir (la cuisine à midi)', () => {
    // Six agents serrés autour d'une table, une case (16 px) d'écart.
    const e = ['Claude', 'Darryl', 'Kelly', 'Oscar', 'Ryan', 'Tom'].map((id, i) =>
      etiquette(id, 500 + (i % 3) * 16, 300 + Math.floor(i / 3) * 16)
    )
    const d = placerEtiquettes(e, K)
    const r = rectangles(e, d)
    for (let i = 0; i < r.length; i++)
      for (let j = i + 1; j < r.length; j++) {
        const separes =
          r[i].droite <= r[j].gauche ||
          r[j].droite <= r[i].gauche ||
          r[i].haut + HAUTEUR_ETIQUETTE <= r[j].haut ||
          r[j].haut + HAUTEUR_ETIQUETTE <= r[i].haut
        expect(separes).toBe(true)
      }
    // Au moins un descend d'un cran plutôt que d'être effacé.
    expect([...d.values()]).toContain(HAUTEUR_ETIQUETTE)
  })

  it('n’affiche qu’un prénom pour deux personnages superposés', () => {
    const d = placerEtiquettes(
      [etiquette('Jim', 50, 50), etiquette('Pam', 50, 50), etiquette('Kevin', 50, 50)],
      K
    )
    expect(d.get('Jim')).toBe(0)
    expect(d.get('Pam')).toBe(HAUTEUR_ETIQUETTE)
    expect(d.get('Kevin')).toBeNull()
  })

  it('fait s’écarter celui qui marche, pas celui qui est arrêté', () => {
    const d = placerEtiquettes(
      [etiquette('Jim', 50, 50, { immobile: false }), etiquette('Pam', 52, 50)],
      K
    )
    expect(d.get('Pam')).toBe(0)
    expect(d.get('Jim')).toBe(HAUTEUR_ETIQUETTE)
  })
})
