import { diffuser } from '../noyau/diffusion'
import { ajouterLigne, cheminDonnees, lireLignes } from '../noyau/stockage'
import { ToursEnCours } from './en-cours'
import type { TourConsomme } from './synthese'

export { synthetiser, type TourConsomme } from './synthese'

const FICHIER_JOURNAL = 'consommation.jsonl'

function prevenirDeLaConsommation(): void {
  diffuser({ type: 'consommation_modifiee' })
}

/** Ajoute le tour au journal et prévient l'interface (`consommation_modifiee`). */
export function enregistrerTour(tour: TourConsomme): void {
  ajouterLigne(cheminDonnees(FICHIER_JOURNAL), tour)
  prevenirDeLaConsommation()
}

/** Les tours en cours : leur consommation se voit avant qu'ils soient au journal. */
export const toursEnCours = new ToursEnCours(enregistrerTour, prevenirDeLaConsommation)

/** Le journal, du plus ancien au plus récent, puis les tours en cours. */
export function lireTours(): TourConsomme[] {
  return [
    ...lireLignes<TourConsomme>(cheminDonnees(FICHIER_JOURNAL)),
    ...toursEnCours.lister(new Date())
  ]
}
