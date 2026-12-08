import type { ReactNode } from 'react'
import { cn } from '@renderer/lib/utils'

interface ProprietesEnTetePage {
  titre: ReactNode
  description?: ReactNode
  /** Boutons alignés à droite du titre. */
  actions?: ReactNode
  className?: string
}

/** En-tête d'une page de contenu : titre, phrase d'explication, actions. */
export function EnTetePage({
  titre,
  description,
  actions,
  className
}: ProprietesEnTetePage): React.JSX.Element {
  return (
    <header className={cn('flex items-end justify-between gap-6', className)}>
      <div className="min-w-0">
        <h1 className="text-titre leading-tight font-semibold tracking-[-0.01em] text-texte">
          {titre}
        </h1>
        {description && <p className="mt-1.5 text-texte-doux">{description}</p>}
      </div>
      {/* `ml-auto` : si la page fait passer l'en-tête sur deux lignes, les actions restent à droite. */}
      {actions && <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}
