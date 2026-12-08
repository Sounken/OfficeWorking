import { useRouteError } from 'react-router'
import { TriangleAlert } from 'lucide-react'
import { EtatVide } from '@renderer/components/EtatVide'
import { Button } from '@renderer/components/ui/button'
import { messageErreur } from '@renderer/lib/erreurs'

/** Dernier recours, quand la coquille elle-même ne s'affiche pas : les erreurs d'une zone sont
 *  d'habitude arrêtées plus bas (`BarriereErreur`). Remplace la page d'erreur de React Router. */
export function ErreurDeRoute(): React.JSX.Element {
  const erreur = useRouteError()
  return (
    <div className="flex h-screen bg-fond-page text-texte">
      <EtatVide
        className="flex-1"
        icone={TriangleAlert}
        titre="L'application n'a pas pu s'afficher."
        description={messageErreur(erreur)}
        action={
          <Button variant="outline" onClick={() => window.location.reload()}>
            Recharger la fenêtre
          </Button>
        }
      />
    </div>
  )
}
