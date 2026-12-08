import { CircleAlert } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'

interface ProprietesMessageErreur {
  children: React.ReactNode
  /** Présent, un bouton « Réessayer » suit le message. */
  onReessayer?: () => void
  className?: string
}

/** Une erreur dite à l'endroit où elle s'est produite : icône, phrase, et la reprise quand
 *  elle a un sens. Annoncée aux lecteurs d'écran dès qu'elle apparaît. */
export function MessageErreur({
  children,
  onReessayer,
  className
}: ProprietesMessageErreur): React.JSX.Element {
  return (
    <div
      role="alert"
      className={cn('fondu flex items-start gap-2 text-libelle text-danger-texte', className)}
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
      <p className="min-w-0">{children}</p>
      {onReessayer && (
        <Button size="xs" variant="outline" className="shrink-0" onClick={onReessayer}>
          Réessayer
        </Button>
      )}
    </div>
  )
}
