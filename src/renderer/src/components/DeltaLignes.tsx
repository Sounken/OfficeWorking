import { compter } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'

/** « +12 −8 » : lignes ajoutées et retirées. */
export function DeltaLignes({
  ajouts,
  suppressions,
  className
}: {
  ajouts: number
  suppressions: number
  className?: string
}): React.JSX.Element {
  return (
    <span className={cn('shrink-0 font-mono text-petite tabular-nums', className)}>
      <span className="text-succes-texte">+{ajouts}</span>{' '}
      <span className="text-danger-texte">−{suppressions}</span>
      <span className="sr-only">
        {' '}
        ({compter(ajouts, 'ligne ajoutée', 'lignes ajoutées')},{' '}
        {compter(suppressions, 'ligne supprimée', 'lignes supprimées')})
      </span>
    </span>
  )
}
