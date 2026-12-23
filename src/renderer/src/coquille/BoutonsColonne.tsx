import { PanelLeft, Search, SquarePen, type LucideIcon } from 'lucide-react'
import { cn } from '@renderer/lib/utils'
import { basculerColonne, useColonneRepliee } from './etat-colonne'
import { LIBELLES_RACCOURCIS } from './raccourcis'
import { useModales } from './useModales'

function Bouton({
  libelle,
  icone: Icone,
  onClick
}: {
  libelle: string
  icone: LucideIcon
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={libelle}
      title={libelle}
      className="inline-flex size-7 items-center justify-center rounded-full text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol-page hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
    >
      <Icone aria-hidden="true" className="size-4" strokeWidth={1.75} />
    </button>
  )
}

/** Replier la colonne, chercher, nouveau fil : dans l'en-tête de la colonne, ou sur la barre du
 *  contenu quand la colonne est repliée. */
export function BoutonsColonne({ className }: { className?: string }): React.JSX.Element {
  const modales = useModales()
  const repliee = useColonneRepliee()
  return (
    <div className={cn('flex items-center gap-0.5 [app-region:no-drag]', className)}>
      <Bouton
        libelle={`${repliee ? 'Afficher' : 'Replier'} la colonne de gauche (${LIBELLES_RACCOURCIS.colonne})`}
        icone={PanelLeft}
        onClick={basculerColonne}
      />
      <Bouton
        libelle={`Commandes et recherche (${LIBELLES_RACCOURCIS.palette})`}
        icone={Search}
        onClick={modales.ouvrirRecherche}
      />
      <Bouton
        libelle={`Nouveau fil (${LIBELLES_RACCOURCIS.nouveau_fil})`}
        icone={SquarePen}
        onClick={() => modales.ouvrirNouveauFil()}
      />
    </div>
  )
}
