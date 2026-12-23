import { Maximize2, Minus, X, type LucideIcon } from 'lucide-react'
import { cn } from '@renderer/lib/utils'

function Pastille({
  libelle,
  icone: Icone,
  couleur,
  onClick
}: {
  libelle: string
  icone: LucideIcon
  couleur: string
  onClick: () => void
}): React.JSX.Element {
  return (
    // Le bouton déborde de sa pastille : 13 px seraient difficiles à viser.
    <button
      type="button"
      aria-label={libelle}
      title={libelle}
      onClick={onClick}
      className="group/pastille inline-flex h-7 w-[22px] items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-vert"
    >
      <span
        className={cn(
          'inline-flex size-[13px] items-center justify-center rounded-full transition-[filter] duration-(--duree-etat) group-active/pastille:brightness-85',
          couleur
        )}
      >
        <Icone
          aria-hidden="true"
          className="size-[9px] text-pastille-symbole opacity-0 transition-opacity duration-(--duree-etat) group-focus-within/fenetre:opacity-100 group-hover/fenetre:opacity-100"
          strokeWidth={3}
        />
      </span>
    </button>
  )
}

/** Réduire, agrandir, fermer : des pastilles à la manière de macOS, à la place des boutons de
 *  Windows. À droite et dans l'ordre de Windows, pour que la main les trouve. Hors des écrans
 *  (`App`) et au-dessus des modales : la fenêtre se ferme même quand un écran est tombé. */
export function BoutonsFenetre(): React.JSX.Element {
  const { fenetre } = window.bureau
  return (
    <div
      role="group"
      aria-label="Fenêtre"
      data-boutons-fenetre
      className="group/fenetre pointer-events-auto fixed top-2 right-4 z-[60] flex h-12 items-center [app-region:no-drag]"
    >
      <Pastille
        libelle="Réduire"
        icone={Minus}
        couleur="bg-pastille-reduire"
        onClick={() => void fenetre.reduire()}
      />
      <Pastille
        libelle="Agrandir ou restaurer"
        icone={Maximize2}
        couleur="bg-pastille-agrandir"
        onClick={() => void fenetre.basculerAgrandie()}
      />
      <Pastille
        libelle="Fermer"
        icone={X}
        couleur="bg-pastille-fermer"
        onClick={() => void fenetre.fermer()}
      />
    </div>
  )
}
