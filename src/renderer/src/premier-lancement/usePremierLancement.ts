import { useEffect, useState } from 'react'

interface PremierLancement {
  /** L'écran du premier lancement est à montrer. */
  ouvert: boolean
  /** « Plus tard » : le chef travaille seul jusqu'au prochain démarrage. */
  reporter: () => void
  /** L'équipe est enregistrée : l'écran ne revient plus. */
  termine: () => void
}

/** Demande au moteur si l'équipe reste à composer, une fois l'interface chargée. Le report ne
 *  vit qu'en mémoire : au prochain démarrage, le moteur répond encore « à composer ». */
export function usePremierLancement(moteurPret: boolean): PremierLancement {
  const [aComposer, setAComposer] = useState(false)
  const [reporte, setReporte] = useState(false)

  useEffect(() => {
    if (!moteurPret) return
    let actif = true
    // Par `then` : un appel qui échoue tout de suite (moteur plus ancien que l'interface, en
    // développement) devient un refus comme les autres au lieu de faire tomber la coquille.
    Promise.resolve()
      .then(() => window.bureau.equipe.aComposer())
      .then(
        (reponse) => {
          if (actif) setAComposer(reponse)
        },
        // Sans réponse du moteur, on n'insiste pas : l'écran reviendra au prochain démarrage.
        () => undefined
      )
    return () => {
      actif = false
    }
  }, [moteurPret])

  return {
    ouvert: aComposer && !reporte,
    reporter: () => setReporte(true),
    termine: () => setAComposer(false)
  }
}
