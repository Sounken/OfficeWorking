import type { ReactNode } from 'react'
import { cn } from '@renderer/lib/utils'
import { CLASSES_TON, type TonStatut } from './statuts'

interface ProprietesPastilleStatut {
  ton: TonStatut
  children: ReactNode
  /** Le point respire : une activité en cours. */
  anime?: boolean
  className?: string
}

/** Statut en pastel : fond teinté, point de couleur et libellé, jamais la couleur seule. */
export function PastilleStatut({
  ton,
  children,
  anime = false,
  className
}: ProprietesPastilleStatut): React.JSX.Element {
  const classes = CLASSES_TON[ton]
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-petite leading-5 font-medium whitespace-nowrap',
        classes.pastille,
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn('size-1.5 rounded-full', classes.point, anime && 'respiration')}
      />
      {children}
    </span>
  )
}
