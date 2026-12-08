import { diffuser } from '../noyau/diffusion'
import { ajouterLigne, cheminDonnees, lireLignes } from '../noyau/stockage'
import type { TourMesure } from './efficacite'

export { mesurerTour, synthetiserEfficacite, type TourMesure } from './efficacite'

// Journal des durées des tours, à côté de celui de la consommation : des temps et des
// identifiants, jamais le contenu des conversations. Les missions gardent leurs dates dans leur
// propre registre.

const FICHIER_JOURNAL = 'durees.jsonl'

/** Ajoute le tour au journal et prévient l'interface (`durees_modifiees`). Accessoire : un
 *  échec d'écriture ne doit pas faire échouer le tour, il part dans le journal du moteur. */
export function enregistrerDureeTour(tour: TourMesure): void {
  try {
    ajouterLigne(cheminDonnees(FICHIER_JOURNAL), tour)
    prevenirDesDurees()
  } catch (erreur) {
    console.error('Durée du tour non enregistrée', erreur)
  }
}

export function prevenirDesDurees(): void {
  diffuser({ type: 'durees_modifiees' })
}

export function lireDureesTours(): TourMesure[] {
  return lireLignes<TourMesure>(cheminDonnees(FICHIER_JOURNAL))
}
