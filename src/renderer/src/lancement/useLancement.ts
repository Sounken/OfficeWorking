import { useEffect, useState } from 'react'
import type { EtatLancement } from '@shared/contrat'
import { messageErreur } from '@renderer/lib/erreurs'

interface Lancement {
  /** `null` avant la première lecture, ou si elle a échoué. */
  etat: EtatLancement | null
  erreur: string | null
}

/** Ce qui lance le projet et ce qui tourne ; `undefined` : pas de projet, rien à lire. */
export function useLancement(projetId: string | undefined): Lancement {
  const [lu, setLu] = useState<{ projetId: string } & Lancement>()

  useEffect(() => {
    if (!projetId) return
    let actif = true
    const noter = (etat: EtatLancement | null, erreur: string | null): void => {
      if (actif) setLu({ projetId, etat, erreur })
    }
    const desabonner = window.bureau.surEvenement((evenement) => {
      if (evenement.type === 'lancement_modifie' && evenement.etat.projetId === projetId) {
        noter(evenement.etat, null)
      }
    })
    window.bureau.lancement.etat(projetId).then(
      (etat) => noter(etat, null),
      (erreur: unknown) => noter(null, messageErreur(erreur))
    )
    return () => {
      actif = false
      desabonner()
    }
  }, [projetId])

  return lu && lu.projetId === projetId ? lu : { etat: null, erreur: null }
}
