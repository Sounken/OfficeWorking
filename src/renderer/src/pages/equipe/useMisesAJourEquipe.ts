import { useCallback, useEffect, useState } from 'react'
import type { MiseAJourFiche } from '@shared/contrat'

interface MisesAJourEquipe {
  misesAJour: MiseAJourFiche[]
  accepter(agentId: string): Promise<void>
  refuser(agentId: string): Promise<void>
}

/** Fiches de l'équipe de départ en attente de la décision de l'utilisateur. Relues à chaque
 *  changement de l'équipe : une fiche modifiée ou supprimée change ce qui est proposé. Accepter
 *  et refuser rendent la liste à jour, qui remplace la précédente. */
export function useMisesAJourEquipe(): MisesAJourEquipe {
  const [misesAJour, setMisesAJour] = useState<MiseAJourFiche[]>([])

  useEffect(() => {
    let actif = true
    function relire(): void {
      window.bureau.equipe.misesAJour().then(
        (liste) => {
          if (actif) setMisesAJour(liste)
        },
        // Le bandeau est un supplément : sans la liste, la page Équipe reste utilisable.
        (erreur: unknown) => console.error("Mises à jour de l'équipe illisibles :", erreur)
      )
    }
    const desabonner = window.bureau.surEvenement((evenement) => {
      if (evenement.type === 'equipe_modifiee') relire()
    })
    relire()
    return () => {
      actif = false
      desabonner()
    }
  }, [])

  const accepter = useCallback(async (agentId: string) => {
    setMisesAJour(await window.bureau.equipe.accepterMiseAJour(agentId))
  }, [])
  const refuser = useCallback(async (agentId: string) => {
    setMisesAJour(await window.bureau.equipe.refuserMiseAJour(agentId))
  }, [])

  return { misesAJour, accepter, refuser }
}
