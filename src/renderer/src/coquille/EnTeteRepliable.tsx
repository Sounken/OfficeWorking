import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { SIGNAUX } from '@renderer/components/signaux-fil'
import { cn } from '@renderer/lib/utils'

interface ProprietesEnTeteRepliable {
  nom: string
  infobulle: string
  deplie: boolean
  onBasculer(): void
  idListe: string
  /** Ce que signalent les fils cachés d'un groupe replié. */
  signal: keyof typeof SIGNAUX | null
  /** Un groupe rangé dans un autre s'écrit plus doucement. */
  discret?: boolean
  /** Les boutons de droite ; ceux qui portent `opacity-0` se montrent au survol (`group/entete`). */
  children: ReactNode
}

/** La ligne d'un groupe de fils dans la colonne : un projet, ou l'un de ses espaces. */
export function EnTeteRepliable({
  nom,
  infobulle,
  deplie,
  onBasculer,
  idListe,
  signal,
  discret,
  children
}: ProprietesEnTeteRepliable): React.JSX.Element {
  return (
    <div className="group/entete flex h-8 items-center rounded-md transition-colors duration-(--duree-etat) hover:bg-fond-survol-page">
      <button
        type="button"
        aria-expanded={deplie}
        aria-controls={idListe}
        onClick={onBasculer}
        title={infobulle}
        className={cn(
          'flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md pl-1.5 text-left text-libelle text-texte focus-visible:outline-2 focus-visible:outline-vert',
          !discret && 'font-medium'
        )}
      >
        <ChevronRight
          aria-hidden="true"
          className={cn(
            'size-3.5 shrink-0 text-texte-doux transition-transform duration-(--duree-etat) ease-out',
            deplie && 'rotate-90'
          )}
          strokeWidth={2}
        />
        <span className="truncate">{nom}</span>
        {signal && (
          <span
            title={SIGNAUX[signal].libelle}
            className={cn('fondu mr-1 ml-auto size-2 shrink-0 rounded-full', SIGNAUX[signal].point)}
          >
            <span className="sr-only">, {SIGNAUX[signal].libelle}</span>
          </span>
        )}
      </button>
      <div className="flex items-center gap-0.5 pr-1">{children}</div>
    </div>
  )
}
