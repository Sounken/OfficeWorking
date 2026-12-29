import { useEffect, useReducer, useState, type ReactNode } from 'react'
import { messageErreur } from '@renderer/lib/erreurs'
import { creerActions } from './actions'
import { ContexteMoteur, type Moteur } from './contexte'
import { ETAT_INITIAL, reduireMoteur } from './etat'

/** Charge l'état du moteur et le tient à jour par ses événements. À poser une fois, au-dessus
 *  de toute l'interface. Pour suivre un nouveau domaine : ajouter son chargement ici, ses
 *  champs à `EtatMoteur` et ses événements à `appliquerEvenement`. */
export function FournisseurMoteur({ children }: { children: ReactNode }): React.JSX.Element {
  const [etat, envoyer] = useReducer(reduireMoteur, ETAT_INITIAL)
  const [actions] = useState(() => creerActions(envoyer))
  const [tentative, setTentative] = useState(0)

  useEffect(() => {
    let actif = true
    // Abonnement avant les lectures : un événement émis pendant le chargement n'est pas
    // perdu, et l'instantané qui suit le remplace (le moteur répond dans l'ordre).
    const desabonner = window.bureau.surEvenement((evenement) =>
      envoyer({ type: 'evenement', evenement })
    )
    Promise.all([
      window.bureau.equipe.lister(),
      window.bureau.equipe.etats(),
      window.bureau.projets.lister(),
      window.bureau.fils.lister(),
      window.bureau.espaces.lister(),
      window.bureau.fils.files(),
      window.bureau.missions.lister(),
      window.bureau.accords.enAttente(),
      window.bureau.reglages.lire(),
      window.bureau.miseAJour.etat()
    ]).then(
      ([equipe, etats, projets, fils, espaces, files, missions, accords, reglages, miseAJour]) => {
        if (actif) {
          envoyer({
            type: 'charge',
            equipe,
            etats,
            projets,
            fils,
            espaces,
            files,
            missions,
            accords,
            reglages,
            miseAJour
          })
        }
      },
      (erreur: unknown) => {
        if (actif) envoyer({ type: 'chargement_echoue', message: messageErreur(erreur) })
      }
    )
    return () => {
      actif = false
      desabonner()
    }
  }, [tentative])

  // Les valeurs initiales d'abord : en développement, le rechargement à chaud garde l'état d'avant
  // une modification, auquel manque tout champ ajouté depuis.
  const moteur: Moteur = {
    ...ETAT_INITIAL,
    ...etat,
    actions,
    recharger: () => {
      envoyer({ type: 'chargement_relance' })
      setTentative((n) => n + 1)
    }
  }

  return <ContexteMoteur value={moteur}>{children}</ContexteMoteur>
}
