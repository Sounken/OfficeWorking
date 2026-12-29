import { useEffect, useState } from 'react'
import type { TerminalDistant } from '@shared/contrat'
import { messageErreur } from '@renderer/lib/erreurs'

export const PARAMETRE_TERMINAL = 'terminal'

export function adresseDuTerminal(terminalId: string): string {
  return `/serveurs/terminaux?${PARAMETRE_TERMINAL}=${terminalId}`
}

interface TerminauxDistants {
  terminaux: TerminalDistant[]
  /** Vrai dès que la liste du moteur est connue. */
  lus: boolean
  erreur: string | null
}

/** Les terminaux ouverts sur des serveurs, tenus par le moteur : ils survivent au changement
 *  d'écran. */
export function useTerminauxDistants(): TerminauxDistants {
  const [situation, setSituation] = useState<TerminauxDistants>({
    terminaux: [],
    lus: false,
    erreur: null
  })
  useEffect(() => {
    let actif = true
    const recevoir = (terminaux: TerminalDistant[]): void => {
      actif = false
      setSituation({ terminaux, lus: true, erreur: null })
    }
    // Un changement annoncé avant la réponse est plus récent qu'elle : la réponse est alors ignorée.
    const desabonner = window.bureau.surEvenement((evenement) => {
      if (evenement.type === 'terminaux_distants_modifies') recevoir(evenement.terminaux)
    })
    window.bureau.serveurs.terminaux().then(
      (terminaux) => actif && recevoir(terminaux),
      (e: unknown) => actif && setSituation({ terminaux: [], lus: true, erreur: messageErreur(e) })
    )
    return () => {
      actif = false
      desabonner()
    }
  }, [])
  return situation
}
