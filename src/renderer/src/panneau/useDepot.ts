import { useEffect, useState } from 'react'
import type { EtatDepot, LecturePr } from '@shared/contrat'
import { messageErreur } from '@renderer/lib/erreurs'
import { garder, rythmeDeRelecture } from './useChangements'

/** Le site contrôle une PR quelques secondes après son ouverture ou un push : on la relit. */
const RELECTURES_PR = 5
const RELECTURE_PR_MS = 3_000

interface Depot {
  etat: EtatDepot | null
  /** `null` tant que la PR de la branche n'est pas lue. */
  lecture: LecturePr | null
  erreur: string | null
}

/** Où en est la copie de travail, relu au rythme du diff, et la PR de sa branche, lue sur le site
 *  seulement quand la branche a bougé ou quand une relecture est demandée (`demande`). */
export function useDepot(
  projetId: string,
  dossier: string,
  demande: number,
  agentAuTravail: boolean
): Depot {
  const [etat, setEtat] = useState<EtatDepot | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [lue, setLue] = useState<{ repere: string; lecture: LecturePr } | null>(null)

  useEffect(() => {
    let actif = true
    let minuterie: ReturnType<typeof setTimeout> | undefined
    async function passer(): Promise<void> {
      if (document.visibilityState === 'visible') {
        try {
          const lu = await window.bureau.depot.etat(projetId, dossier)
          if (!actif) return
          setEtat((avant) => garder(avant, lu))
          setErreur(null)
        } catch (echec) {
          if (actif) setErreur(messageErreur(echec))
        }
      }
      if (actif) minuterie = setTimeout(() => void passer(), rythmeDeRelecture(agentAuTravail))
    }
    void passer()
    return () => {
      actif = false
      clearTimeout(minuterie)
    }
  }, [projetId, dossier, demande, agentAuTravail])

  // Ce dont la PR dépend ; `null` : pas de PR à lire.
  const repere =
    etat?.hebergement?.jeton && etat.poussee && !etat.surPrincipale && etat.commitsAPousser === 0
      ? `${etat.hebergement.site} ${etat.hebergement.depot} ${etat.branche} ${etat.commit}`
      : null
  const commit = etat?.commit
  useEffect(() => {
    if (repere === null) return
    const cle = repere
    let actif = true
    let minuterie: ReturnType<typeof setTimeout> | undefined
    async function lire(restantes: number): Promise<void> {
      let lecture: LecturePr
      try {
        lecture = await window.bureau.depot.pr(projetId, dossier)
      } catch (echec) {
        lecture = { lue: false, message: messageErreur(echec) }
      }
      if (!actif) return
      setLue((avant) => garder(avant, { repere: cle, lecture }))
      const pr = lecture.lue ? lecture.pr : null
      const enControle =
        pr?.etat === 'ouverte' && (pr.fusionnable !== 'oui' || pr.commit !== commit)
      if (enControle && restantes > 0) {
        minuterie = setTimeout(() => void lire(restantes - 1), RELECTURE_PR_MS)
      }
    }
    void lire(RELECTURES_PR)
    return () => {
      actif = false
      clearTimeout(minuterie)
    }
  }, [projetId, dossier, repere, commit, demande])

  return { etat, lecture: lue !== null && lue.repere === repere ? lue.lecture : null, erreur }
}
