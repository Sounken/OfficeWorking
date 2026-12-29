import {
  Armchair,
  CalendarClock,
  Database,
  Gauge,
  House,
  Server,
  Settings,
  UsersRound,
  type LucideIcon
} from 'lucide-react'

export interface EntreeMenu {
  /** Route de la rubrique ; l'entrée reste allumée sur ses sous-pages. */
  chemin: string
  libelle: string
  icone: LucideIcon
}

/** Rubriques de la colonne de gauche, dans l'ordre d'affichage. Ajouter une rubrique : une
 *  ligne ici, et sa route dans `routes.tsx`. */
export const MENU: EntreeMenu[] = [
  { chemin: '/', libelle: 'Accueil', icone: House },
  { chemin: '/bureau', libelle: 'Bureau', icone: Armchair },
  { chemin: '/equipe', libelle: 'Équipe', icone: UsersRound },
  { chemin: '/tableau-de-bord', libelle: 'Tableau de bord', icone: Gauge },
  { chemin: '/automatisations', libelle: 'Automatisations', icone: CalendarClock },
  { chemin: '/connexions', libelle: 'Bases de données', icone: Database },
  { chemin: '/serveurs', libelle: 'Serveurs', icone: Server },
  { chemin: '/reglages', libelle: 'Réglages', icone: Settings }
]
