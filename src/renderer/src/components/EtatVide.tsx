import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@renderer/lib/utils'

interface ProprietesEtatVide {
  /** Icône au trait fin, ou un visuel (un avatar) à la place. */
  icone?: LucideIcon
  visuel?: ReactNode
  titre: ReactNode
  description?: ReactNode
  /** L'invitation : un bouton ou un lien qui fait sortir de l'état vide. */
  action?: ReactNode
  className?: string
}

/** Ce qui s'affiche à la place d'un contenu absent : jamais un cadre vide, toujours une
 *  phrase qui dit pourquoi et, quand il y en a une, l'action qui le remplit. */
export function EtatVide({
  icone: Icone,
  visuel,
  titre,
  description,
  action,
  className
}: ProprietesEtatVide): React.JSX.Element {
  return (
    <div
      className={cn(
        'cascade-page flex flex-col items-center justify-center px-6 text-center',
        className
      )}
    >
      {visuel ??
        (Icone && (
          <span className="mb-4 inline-flex size-11 items-center justify-center rounded-lg bg-vert-voile text-vert-fonce">
            <Icone aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </span>
        ))}
      <h2 className="text-[16px] font-semibold text-texte">{titre}</h2>
      {description && (
        <p className="mt-1.5 max-w-[46ch] text-pretty text-texte-doux">{description}</p>
      )}
      {action && <div className="mt-5 flex items-center gap-2">{action}</div>}
    </div>
  )
}
