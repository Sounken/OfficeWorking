export interface Point {
  x: number
  y: number
}

const PRECISION = 2

function nombre(valeur: number): string {
  return valeur.toFixed(PRECISION)
}

/** Chemin SVG d'une courbe lissée passant par chaque point, sans jamais dépasser ses voisins
 *  (interpolation monotone de Fritsch et Carlson) : un jour à zéro reste à zéro, au lieu de
 *  plonger sous l'axe comme le ferait une simple courbe de Bézier. */
export function cheminLisse(points: Point[]): string {
  if (points.length === 0) return ''
  const [premier] = points
  if (points.length === 1) return `M${nombre(premier.x)},${nombre(premier.y)}`

  const ecarts: number[] = []
  const pentes: number[] = []
  for (let i = 0; i < points.length - 1; i++) {
    ecarts.push(points[i + 1].x - points[i].x)
    pentes.push((points[i + 1].y - points[i].y) / ecarts[i])
  }

  // Tangente en chaque point : moyenne des pentes voisines, nulle à un sommet ou un creux.
  const tangentes = points.map((_, i) => {
    if (i === 0) return pentes[0]
    if (i === points.length - 1) return pentes[pentes.length - 1]
    return pentes[i - 1] * pentes[i] <= 0 ? 0 : (pentes[i - 1] + pentes[i]) / 2
  })

  // Bride les tangentes trop fortes, qui feraient sortir la courbe de l'intervalle.
  for (let i = 0; i < pentes.length; i++) {
    if (pentes[i] === 0) {
      tangentes[i] = 0
      tangentes[i + 1] = 0
      continue
    }
    const a = tangentes[i] / pentes[i]
    const b = tangentes[i + 1] / pentes[i]
    const somme = a * a + b * b
    if (somme > 9) {
      const facteur = 3 / Math.sqrt(somme)
      tangentes[i] = facteur * a * pentes[i]
      tangentes[i + 1] = facteur * b * pentes[i]
    }
  }

  let chemin = `M${nombre(premier.x)},${nombre(premier.y)}`
  for (let i = 0; i < points.length - 1; i++) {
    const tiers = ecarts[i] / 3
    const depart = points[i]
    const arrivee = points[i + 1]
    chemin +=
      ` C${nombre(depart.x + tiers)},${nombre(depart.y + tangentes[i] * tiers)}` +
      ` ${nombre(arrivee.x - tiers)},${nombre(arrivee.y - tangentes[i + 1] * tiers)}` +
      ` ${nombre(arrivee.x)},${nombre(arrivee.y)}`
  }
  return chemin
}
