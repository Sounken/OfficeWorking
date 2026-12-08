import { useEffect, useRef, useState } from 'react'
import type { ResultatTest } from '@shared/contrat'
import { messageErreur } from '@renderer/lib/erreurs'

export type EtatTest = { etat: 'en_cours' } | { etat: 'fini'; resultat: ResultatTest }

interface TestsConnexion {
  /** Dernier test de chaque connexion testée depuis l'ouverture de l'écran. */
  tests: Record<string, EtatTest>
  tester(connexionId: string): Promise<void>
  /** Oublie le résultat d'une connexion modifiée ou supprimée : il ne vaut plus. */
  oublier(connexionId: string): void
}

export function useTestsConnexion(): TestsConnexion {
  const [tests, setTests] = useState<Record<string, EtatTest>>({})
  // Jeton du dernier test lancé par connexion : un test relancé, ou un résultat oublié entre-temps,
  // rend la réponse précédente caduque.
  const jetons = useRef(new Map<string, number>())
  const compteur = useRef(0)
  const monte = useRef(true)

  useEffect(() => {
    monte.current = true
    return () => {
      monte.current = false
    }
  }, [])

  async function tester(connexionId: string): Promise<void> {
    const jeton = ++compteur.current
    jetons.current.set(connexionId, jeton)
    setTests((avant) => ({ ...avant, [connexionId]: { etat: 'en_cours' } }))

    let resultat: ResultatTest
    try {
      resultat = await window.bureau.connexions.tester(connexionId)
    } catch (erreur) {
      // Le moteur rend un échec attendu dans le résultat ; une anomalie s'affiche de même.
      resultat = { reussi: false, message: messageErreur(erreur) }
    }
    if (!monte.current || jetons.current.get(connexionId) !== jeton) return
    setTests((avant) => ({ ...avant, [connexionId]: { etat: 'fini', resultat } }))
  }

  function oublier(connexionId: string): void {
    jetons.current.delete(connexionId)
    setTests((avant) => {
      const reste = { ...avant }
      delete reste[connexionId]
      return reste
    })
  }

  return { tests, tester, oublier }
}
