import { Navigate, type RouteObject } from 'react-router'
import { Coquille } from './coquille/Coquille'
import { ErreurDeRoute } from './coquille/ErreurDeRoute'
import { Accueil } from './pages/Accueil'
import { PageBureau } from './pages/PageBureau'
import { PageCanal } from './pages/canal/PageCanal'
import { PageConnexions } from './pages/connexions/PageConnexions'
import { PageEquipe } from './pages/equipe/PageEquipe'
import { PageReglages } from './pages/reglages/PageReglages'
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
      { path: 'canal/:projetId', element: <PageCanal /> },
      { path: 'bureau', element: <PageBureau /> },
      { path: 'equipe', element: <PageEquipe /> },
      { path: 'tableau-de-bord', element: <PageTableauDeBord /> },
      { path: 'connexions', element: <PageConnexions /> },
      { path: 'reglages', element: <PageReglages /> },
      { path: '*', element: <Navigate to="/" replace /> }
    ]
  }
]
