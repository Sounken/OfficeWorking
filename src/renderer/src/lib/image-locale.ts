import { useEffect, useState } from 'react'
import type { ResultatImage } from '@shared/contrat'
import { messageErreur } from './erreurs'

export function nomDuFichier(chemin: string): string {
  return chemin.slice(Math.max(chemin.lastIndexOf('\\'), chemin.lastIndexOf('/')) + 1)
}

/** Image du disque, lue par le moteur (la fenêtre n'a pas accès aux fichiers). `null` tant
 *  qu'elle n'est pas lue, ou sans chemin. */
export function useImageLocale(chemin: string | null): ResultatImage | null {
  const [charge, setCharge] = useState<{ chemin: string; resultat: ResultatImage } | null>(null)

  useEffect(() => {
    if (chemin === null) return
    // La réponse d'une image déjà quittée est ignorée.
    let actif = true
    window.bureau.fichiers.lireImage(chemin).then(
      (resultat) => {
        if (actif) setCharge({ chemin, resultat })
      },
      (erreur: unknown) => {
        if (actif)
          setCharge({ chemin, resultat: { reussi: false, message: messageErreur(erreur) } })
      }
    )
    return () => {
      actif = false
    }
  }, [chemin])

  // L'état dérivé se calcule au rendu : une réponse qui n'est pas celle de l'image demandée
  // vaut « en chargement ».
  return charge?.chemin === chemin ? charge.resultat : null
}
