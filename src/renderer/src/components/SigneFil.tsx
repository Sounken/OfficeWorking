import type { LucideIcon } from 'lucide-react'
import { cn } from '@renderer/lib/utils'
import type { SignalFil } from '@renderer/moteur/fils-lus'
import { AnimationTravail } from './AnimationTravail'
import { SIGNAUX } from './signaux-fil'

/** Le repère d'un fil dans la colonne, à la manière de Paradev : un point, ou l'icône de ce qu'est
 *  le fil, à la couleur de son état ; la grille animée pendant le travail. */
export function SigneFil({
  signal,
  icone: Icone,
  className
}: {
  signal: SignalFil
  icone?: LucideIcon
  className?: string
}): React.JSX.Element {
  const { libelle, point, icone } = SIGNAUX[signal]
  return (
    <span
      title={libelle}
      className={cn('flex size-4 shrink-0 items-center justify-center', className)}
    >
      {signal === 'travaille' ? (
        <AnimationTravail />
      ) : Icone ? (
        <Icone aria-hidden="true" className={cn('size-4', icone)} strokeWidth={1.75} />
      ) : (
        <span aria-hidden="true" className={cn('size-2 rounded-full', point)} />
      )}
      <span className="sr-only">{libelle}</span>
    </span>
  )
}
