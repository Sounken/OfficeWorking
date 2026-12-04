import type { Case } from './plan'

/** Coût d'un changement de direction : assez faible pour ne jamais allonger un trajet, assez
 *  fort pour préférer, entre deux chemins de même longueur, celui qui tourne le moins (un
 *  personnage qui zigzague en escalier ne marche pas comme quelqu'un). */
const COUT_VIRAGE = 0.001

const DIRECTIONS = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 }
] as const

/**
 * Plus court chemin sur une grille, en quatre directions (A*).
 *
 * `cout(x, y)` donne le prix pour entrer dans une case, `Infinity` si elle ne se traverse pas ;
 * la case d'arrivée est atteinte même si elle est chère (un siège, par exemple).
 * Rend les cases à parcourir, sans le départ et avec l'arrivée : `[]` si l'on y est déjà,
 * `null` si l'arrivée ne se rejoint pas.
 */
export function trouverChemin(
  depart: Case,
  arrivee: Case,
  cout: (x: number, y: number) => number,
  largeur: number,
  hauteur: number
): Case[] | null {
  if (depart.x === arrivee.x && depart.y === arrivee.y) return []
  if (!Number.isFinite(cout(arrivee.x, arrivee.y))) return null

  // Un nœud est une case et la direction par laquelle on y est entré, pour compter les virages.
  const nombre = largeur * hauteur * 4
  const meilleur = new Float64Array(nombre).fill(Infinity)
  const precedent = new Int32Array(nombre).fill(-1)
  const ferme = new Uint8Array(nombre)
  const ouverts = new TasMin()

  const estimation = (x: number, y: number): number =>
    Math.abs(x - arrivee.x) + Math.abs(y - arrivee.y)
  const noeud = (x: number, y: number, d: number): number => (y * largeur + x) * 4 + d

  for (let d = 0; d < 4; d++) {
    const n = noeud(depart.x, depart.y, d)
    meilleur[n] = 0
    ouverts.ajouter(n, estimation(depart.x, depart.y))
  }

  while (!ouverts.vide()) {
    const n = ouverts.extraire()
    if (ferme[n]) continue
    ferme[n] = 1
    const d = n % 4
    const index = (n - d) / 4
    const x = index % largeur
    const y = (index - x) / largeur
    if (x === arrivee.x && y === arrivee.y) return reconstruire(n, precedent, largeur)

    for (let nd = 0; nd < 4; nd++) {
      const vx = x + DIRECTIONS[nd].x
      const vy = y + DIRECTIONS[nd].y
      if (vx < 0 || vy < 0 || vx >= largeur || vy >= hauteur) continue
      const prix = cout(vx, vy)
      if (!Number.isFinite(prix)) continue
      const voisin = noeud(vx, vy, nd)
      if (ferme[voisin]) continue
      const total = meilleur[n] + prix + (nd === d ? 0 : COUT_VIRAGE)
      if (total >= meilleur[voisin]) continue
      meilleur[voisin] = total
      precedent[voisin] = n
      ouverts.ajouter(voisin, total + estimation(vx, vy))
    }
  }
  return null
}

function reconstruire(fin: number, precedent: Int32Array, largeur: number): Case[] {
  const chemin: Case[] = []
  for (let n = fin; precedent[n] !== -1; n = precedent[n]) {
    const index = (n - (n % 4)) / 4
    chemin.push({ x: index % largeur, y: Math.floor(index / largeur) })
  }
  return chemin.reverse()
}

/** File de priorité minimale (tas binaire) : la grille du bureau est petite, mais un tas évite
 *  qu'une carte plus grande ralentisse chaque redirection. */
class TasMin {
  private readonly valeurs: number[] = []
  private readonly priorites: number[] = []

  vide(): boolean {
    return this.valeurs.length === 0
  }

  ajouter(valeur: number, priorite: number): void {
    this.valeurs.push(valeur)
    this.priorites.push(priorite)
    let i = this.valeurs.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.priorites[parent] <= this.priorites[i]) break
      this.echanger(i, parent)
      i = parent
    }
  }

  extraire(): number {
    const sommet = this.valeurs[0]
    const dernier = this.valeurs.length - 1
    this.echanger(0, dernier)
    this.valeurs.pop()
    this.priorites.pop()
    let i = 0
    for (;;) {
      const g = 2 * i + 1
      const d = g + 1
      let plusPetit = i
      if (g < this.valeurs.length && this.priorites[g] < this.priorites[plusPetit]) plusPetit = g
      if (d < this.valeurs.length && this.priorites[d] < this.priorites[plusPetit]) plusPetit = d
      if (plusPetit === i) break
      this.echanger(i, plusPetit)
      i = plusPetit
    }
    return sommet
  }

  private echanger(a: number, b: number): void {
    ;[this.valeurs[a], this.valeurs[b]] = [this.valeurs[b], this.valeurs[a]]
    ;[this.priorites[a], this.priorites[b]] = [this.priorites[b], this.priorites[a]]
  }
}
