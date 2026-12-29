import { Navigate, type RouteObject } from 'react-router'
import { Coquille } from './coquille/Coquille'
import { ErreurDeRoute } from './coquille/ErreurDeRoute'
import { Accueil } from './pages/Accueil'
import { PageAutomatisations } from './pages/automatisations/PageAutomatisations'
import { PageConnexions } from './pages/connexions/PageConnexions'
import { PageEquipe } from './pages/equipe/PageEquipe'
import { PageReglages } from './pages/reglages/PageReglages'
import { PageServeurs } from './pages/serveurs/PageServeurs'
import { PageTerminaux } from './pages/serveurs/PageTerminaux'
import { PageTableauDeBord } from './pages/tableau-de-bord/PageTableauDeBord'
import { PageFil } from './pages/fil/PageFil'

/** Les écrans de l'application, tous dans la coquille. Ajouter un écran : une route ici, et
 *  son entrée de menu dans `coquille/menu.ts` s'il en a une. Une erreur d'affichage s'arrête à
 *  sa zone dans la coquille (`BarriereErreur`) ; `ErreurDeRoute` ne sert qu'en dernier recours. */
export const routes: RouteObject[] = [
  {
    element: <Coquille />,
    errorElement: <ErreurDeRoute />,
    children: [
      { index: true, element: <Accueil /> },
      { path: 'fil/:filId', element: <PageFil /> },
      { path: 'equipe', element: <PageEquipe /> },
      { path: 'tableau-de-bord', element: <PageTableauDeBord /> },
      { path: 'automatisations', element: <PageAutomatisations /> },
      { path: 'connexions', element: <PageConnexions /> },
      { path: 'serveurs', element: <PageServeurs /> },
      { path: 'serveurs/terminaux', element: <PageTerminaux /> },
      { path: 'reglages', element: <PageReglages /> },
      { path: '*', element: <Navigate to="/" replace /> }
    ]
  }
]
