import {
  AppWindow,
  Armchair,
  Code2,
  FolderTree,
  Globe,
  Smartphone,
  SquareTerminal,
  type LucideIcon
} from 'lucide-react'
import type { OngletPanneau } from './etat-panneau'

export const OUTILS: Record<OngletPanneau, { libelle: string; icone: LucideIcon }> = {
  terminal: { libelle: 'Terminal', icone: SquareTerminal },
  navigateur: { libelle: 'Navigateur', icone: Globe },
  changes: { libelle: 'Changes', icone: Code2 },
  fichiers: { libelle: 'Fichiers', icone: FolderTree },
  page: { libelle: 'Page', icone: AppWindow },
  bureau: { libelle: 'Bureau', icone: Armchair }
}

/** Le navigateur, sur l'écran d'un téléphone : une tuile, pas un onglet de plus. */
export const MOBILE = { libelle: 'Mobile', icone: Smartphone }
/** L'appareil imité quand on ouvre « Mobile » ; il se change dans la barre du navigateur. */
export const APPAREIL_PAR_DEFAUT = 'iphone-16'
