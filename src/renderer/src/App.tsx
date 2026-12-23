import { createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { TooltipProvider } from './components/ui/tooltip'
import { BoutonsFenetre } from './coquille/BoutonsFenetre'
import { FournisseurMoteur } from './moteur/FournisseurMoteur'
import { routes } from './routes'

// Routage par l'ancre (`#/fil/…`) : la fenêtre est chargée depuis un fichier, sans serveur.
const routeur = createHashRouter(routes)

function App(): React.JSX.Element {
  return (
    <FournisseurMoteur>
      <TooltipProvider>
        <RouterProvider router={routeur} />
        <BoutonsFenetre />
      </TooltipProvider>
    </FournisseurMoteur>
  )
}

export default App
