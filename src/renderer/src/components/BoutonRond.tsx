import { cn } from '@renderer/lib/utils'

interface ProprietesBoutonRond {
  libelle: string
  /** Bouton secondaire, en contour : il ne rivalise pas avec le bouton plein. */
  contour?: boolean
  type?: 'button' | 'submit'
  disabled: boolean
  onClick?(): void
  children: React.ReactNode
}

/** Le bouton rond de la saisie : envoyer (plein), ou arrêter l'agent (en contour). Partagé par
 *  la saisie d'un fil et celle du canal. */
export function BoutonRond({
  libelle,
  contour = false,
  type = 'button',
  disabled,
  onClick,
  children
}: ProprietesBoutonRond): React.JSX.Element {
  return (
    <button
      type={type}
      aria-label={libelle}
      title={libelle}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-full transition-[background-color,scale,opacity] duration-(--duree-etat) ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert active:scale-95 active:duration-(--duree-pression) disabled:cursor-default',
        contour
          ? 'border border-bordure-forte text-texte-doux hover:bg-fond-survol hover:text-texte disabled:opacity-50'
          : 'bg-vert text-sur-vert hover:bg-vert-fonce disabled:bg-bordure-forte disabled:text-surface'
      )}
    >
      {children}
    </button>
  )
}
