import type { ReactNode } from 'react'
import { Outlet } from 'react-router'
import { PlugZap } from 'lucide-react'
import { EtatVide } from '@renderer/components/EtatVide'
import { Button } from '@renderer/components/ui/button'
import { DemandesAccord } from '@renderer/accords/DemandesAccord'
import { useMoteur } from '@renderer/moteur/contexte'
import { ColonneGauche } from './ColonneGauche'
import { ModalesCoquille } from './ModalesCoquille'

interface ProprietesCoquille {
  /** Panneau fixe à droite du contenu (missions…). Absent, le contenu prend la place. */
  panneauDroit?: ReactNode
}

const ID_CONTENU = 'contenu-principal'

/** La fenêtre : colonne de navigation, contenu de la route ouverte, panneau de droite
 *  éventuel, et les modales partagées. */
export function Coquille({ panneauDroit }: ProprietesCoquille): React.JSX.Element {
  const { chargement, erreurChargement, recharger } = useMoteur()

  return (
    // Chiffres proportionnels par défaut : avec Inter, les chiffres tabulaires du thème
    // élargissent aussi le trait d'union (« custom - agent »). Les heures, coûts et compteurs
    // repassent en tabulaires là où ils s'alignent.
    <div className="flex h-screen overflow-hidden bg-fond-page text-texte normal-nums">
      <button
        type="button"
        onClick={() => document.getElementById(ID_CONTENU)?.focus()}
        className="sr-only z-50 rounded-md bg-surface px-3 py-2 text-libelle focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:outline-2 focus:outline-vert"
      >
        Aller au contenu
      </button>
      <ColonneGauche />
      <main
        id={ID_CONTENU}
        tabIndex={-1}
        className="my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg border border-bordure bg-surface outline-none"
      >
        {chargement === 'pret' && <Outlet />}
        {chargement === 'erreur' && (
          <EtatVide
            className="flex-1"
            icone={PlugZap}
            titre="Le moteur de l'application ne répond pas."
            description={erreurChargement}
            action={
              <Button variant="outline" onClick={recharger}>
                Réessayer
              </Button>
            }
          />
        )}
      </main>
      {panneauDroit && (
        <aside className="my-2 mr-2 flex w-[320px] shrink-0 flex-col overflow-hidden rounded-lg border border-bordure bg-surface">
          {panneauDroit}
        </aside>
      )}
      {chargement === 'pret' && <ModalesCoquille />}
      {chargement === 'pret' && <DemandesAccord />}
    </div>
  )
}
