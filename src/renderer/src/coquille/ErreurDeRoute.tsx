import { useRouteError } from 'react-router'
import { TriangleAlert } from 'lucide-react'
import { EtatVide } from '@renderer/components/EtatVide'
import { Button } from '@renderer/components/ui/button'
import { CONSEIL_MOTEUR_EN_RETARD, messageErreur, moteurEnRetard } from '@renderer/lib/erreurs'

/** Dernier recours, quand la coquille elle-même ne s'affiche pas : les erreurs d'une zone sont
 *  d'habitude arrêtées plus bas (`BarriereErreur`). Remplace la page d'erreur de React Router. */
export function ErreurDeRoute(): React.JSX.Element {
  const erreur = useRouteError()
  // Un moteur plus ancien que l'interface ne se répare pas en rechargeant la fenêtre.
  const enRetard = moteurEnRetard(erreur)
  return (
    <div className="flex h-screen bg-fond-page text-texte">
      <div aria-hidden="true" className="zone-tirable fixed inset-x-0 top-0 h-10" />
      <EtatVide
        className="flex-1"
        icone={TriangleAlert}
        titre="L'application n'a pas pu s'afficher."
        description={enRetard ? CONSEIL_MOTEUR_EN_RETARD : messageErreur(erreur)}
        action={
          enRetard ? undefined : (
            <Button variant="outline" onClick={() => window.location.reload()}>
              Recharger la fenêtre
            </Button>
          )
        }
      />
    </div>
  )
}
