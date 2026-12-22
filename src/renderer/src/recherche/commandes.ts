import type { LucideIcon } from 'lucide-react'

/** Une commande de la palette (Ctrl+K). */
export interface Commande {
  id: string
  libelle: string
  /** Autres mots qui la trouvent, sans être affichés. */
  motsCles?: string
  icone: LucideIcon
  /** Raccourci clavier, tel qu'affiché. */
  raccourci?: string
  /** Lance la commande. Elle ferme elle-même la palette (navigation ou `fermer`). */
  lancer(): void
}

function simplifier(texte: string): string {
  return texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Vrai si chaque mot cherché commence un mot du texte : « nou fil » trouve « Nouveau fil ». */
export function correspond(cherche: string, texte: string): boolean {
  const mots = simplifier(texte).split(/[^\p{L}\p{N}]+/u)
  return simplifier(cherche)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .every((mot) => mots.some((candidat) => candidat.startsWith(mot)))
}

export function filtrerCommandes(commandes: readonly Commande[], cherche: string): Commande[] {
  return commandes.filter((c) => correspond(cherche, `${c.libelle} ${c.motsCles ?? ''}`))
}
