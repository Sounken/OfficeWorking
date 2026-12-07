import { useEffect, useState } from 'react'
import type { Quota, SyntheseConsommation } from '@shared/contrat'
import { useMaintenant } from '@renderer/lib/dates'
import { messageErreur } from '@renderer/lib/erreurs'
import { useMoteur } from '@renderer/moteur/contexte'

export interface Usage {
  consommation: SyntheseConsommation
  quotas: Quota[]
}

export type LectureUsage =
  | { etat: 'en_cours' }
  | { etat: 'pret'; usage: Usage }
  | { etat: 'erreur'; message: string }

/** La dépense du jour et les limites de l'abonnement. Relues à chaque tour compté, et chaque
 *  minute : sans tour, le jour change et une limite se remet à zéro. */
export function useUsage(): LectureUsage {
  const { versionConsommation } = useMoteur()
  const maintenant = useMaintenant()
  const [lecture, setLecture] = useState<LectureUsage>({ etat: 'en_cours' })

  useEffect(() => {
    let perimee = false
    Promise.all([
      window.bureau.tableauDeBord.consommation(),
      window.bureau.tableauDeBord.quotas()
    ]).then(
      ([consommation, quotas]) => {
        if (!perimee) setLecture({ etat: 'pret', usage: { consommation, quotas } })
      },
      (erreur: unknown) => {
        if (!perimee) setLecture({ etat: 'erreur', message: messageErreur(erreur) })
      }
    )
    return () => {
      perimee = true
    }
  }, [versionConsommation, maintenant])

  return lecture
}
