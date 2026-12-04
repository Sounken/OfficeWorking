import { Navigate, type RouteObject } from 'react-router'
import { Coquille } from './coquille/Coquille'
import { Accueil } from './pages/Accueil'
import { PageFil } from './pages/fil/PageFil'

/** Les écrans de l'application, tous dans la coquille. Ajouter un écran : une route ici, et
 *  son entrée de menu dans `coquille/menu.ts` s'il en a une. */
export const routes: RouteObject[] = [
  {
    element: <Coquille />,
    children: [
      { index: true, element: <Accueil /> },
      { path: 'fil/:filId', element: <PageFil /> },
      { path: '*', element: <Navigate to="/" replace /> }
    ]
  }
]
