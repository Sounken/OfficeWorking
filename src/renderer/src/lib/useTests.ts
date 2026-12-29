import { useEffect, useRef, useState } from 'react'
import type { ResultatTest } from '@shared/contrat'
import { messageErreur } from '@renderer/lib/erreurs'

/** Un test de serveur peut aussi rendre l'empreinte à reconnaître. */
type Resultat = ResultatTest & { empreinteAReconnaitre?: string | null }

export type EtatTest = { etat: 'en_cours' } | { etat: 'fini'; resultat: Resultat }

interface Tests {
  /** Dernier test de chaque élément (connexion, serveur) testé depuis l'ouverture de l'écran. */
  tests: Record<string, EtatTest>
  /** `appel` : une autre action que le test de l'écran, dont le résultat s'affiche au même endroit. */
  tester(id: string, appel?: () => Promise<Resultat>): Promise<void>
  /** Oublie le résultat d'un élément modifié ou supprimé : il ne vaut plus. */
  oublier(id: string): void
}

export function useTests(appeler: (id: string) => Promise<Resultat>): Tests {
  const [tests, setTests] = useState<Record<string, EtatTest>>({})
  // Jeton du dernier test lancé par élément : un test relancé, ou un résultat oublié entre-temps,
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

  async function tester(id: string, appel = () => appeler(id)): Promise<void> {
    const jeton = ++compteur.current
    jetons.current.set(id, jeton)
    setTests((avant) => ({ ...avant, [id]: { etat: 'en_cours' } }))

    let resultat: Resultat
    try {
      resultat = await appel()
    } catch (erreur) {
      // Le moteur rend un échec attendu dans le résultat ; une anomalie s'affiche de même.
      resultat = { reussi: false, message: messageErreur(erreur) }
    }
    if (!monte.current || jetons.current.get(id) !== jeton) return
    setTests((avant) => ({ ...avant, [id]: { etat: 'fini', resultat } }))
  }

  function oublier(id: string): void {
    jetons.current.delete(id)
    setTests((avant) => {
      const reste = { ...avant }
      delete reste[id]
      return reste
    })
  }

  return { tests, tester, oublier }
}
