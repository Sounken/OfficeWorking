import { House, type LucideIcon } from 'lucide-react'

export interface EntreeMenu {
  /** Route de la rubrique ; l'entrée reste allumée sur ses sous-pages. */
  chemin: string
  libelle: string
  icone: LucideIcon
}

/** Rubriques de la colonne de gauche, dans l'ordre d'affichage. Ajouter une rubrique : une
 *  ligne ici, et sa route dans `routes.tsx`. */
export const MENU: EntreeMenu[] = [{ chemin: '/', libelle: 'Accueil', icone: House }]
