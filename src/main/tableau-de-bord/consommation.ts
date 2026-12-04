import { diffuser } from '../noyau/diffusion'
import { ajouterLigne, cheminDonnees, lireLignes } from '../noyau/stockage'
import type { TourConsomme } from './synthese'

export { synthetiser, type TourConsomme } from './synthese'

const FICHIER_JOURNAL = 'consommation.jsonl'

/** Ajoute le tour au journal et prévient l'interface (`consommation_modifiee`). */
export function enregistrerTour(tour: TourConsomme): void {
  ajouterLigne(cheminDonnees(FICHIER_JOURNAL), tour)
  diffuser({ type: 'consommation_modifiee' })
}

/** Tous les tours du journal, du plus ancien au plus récent. */
export function lireTours(): TourConsomme[] {
  return lireLignes<TourConsomme>(cheminDonnees(FICHIER_JOURNAL))
}
