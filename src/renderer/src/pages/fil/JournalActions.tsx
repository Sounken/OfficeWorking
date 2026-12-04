import { useId, useState } from 'react'
import {
  Ban,
  Check,
  ChevronRight,
  LoaderCircle,
  TriangleAlert,
  type LucideIcon
} from 'lucide-react'
import type { Action, EtatAction } from '@shared/contrat'
import { compter } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'

/** Pendant le travail, les dernières actions restent visibles ; le reste se replie. */
const VISIBLES_PENDANT_LE_TRAVAIL = 3

// L'état se lit à la forme de l'icône et, pour un échec, à un mot : jamais à la couleur seule.
const PRESENTATION: Record<EtatAction, { icone: LucideIcon; mot: string | null; classes: string }> =
  {
    en_cours: {
      icone: LoaderCircle,
      mot: null,
      classes: 'text-texte-doux motion-safe:animate-spin'
    },
    faite: { icone: Check, mot: null, classes: 'text-texte-pale' },
    refusee: { icone: Ban, mot: 'refusée', classes: 'text-attention-texte' },
    en_erreur: { icone: TriangleAlert, mot: 'en erreur', classes: 'text-danger-texte' }
  }

interface ProprietesJournalActions {
  actions: Action[]
  /** La réponse s'écrit encore. */
  enCours: boolean
}

/** Les outils appelés par l'agent pendant un tour, une ligne chacun. */
export function JournalActions({ actions, enCours }: ProprietesJournalActions): React.JSX.Element {
  const [deplie, setDeplie] = useState(false)
  const idListe = useId()
  const visibles = deplie ? actions : enCours ? actions.slice(-VISIBLES_PENDANT_LE_TRAVAIL) : []
  const masquees = actions.length - visibles.length
  const echecs = actions.filter(
    (action) => action.etat === 'refusee' || action.etat === 'en_erreur'
  )

  let libelle: string
  if (deplie) libelle = 'Replier les actions'
  else if (enCours) libelle = compter(masquees, 'action précédente', 'actions précédentes')
  else
    libelle =
      compter(actions.length, 'action', 'actions') +
      (echecs.length > 0 ? `, dont ${compter(echecs.length, 'échec', 'échecs')}` : '')

  return (
    <div className="my-2">
      {(masquees > 0 || deplie) && (
        <button
          type="button"
          aria-expanded={deplie}
          aria-controls={idListe}
          onClick={() => setDeplie(!deplie)}
          className="-ml-1 flex items-center gap-1 rounded-md px-1 py-0.5 text-petite text-texte-doux transition-colors duration-(--duree-etat) hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
        >
          <ChevronRight
            aria-hidden="true"
            className={cn(
              'size-3.5 transition-transform duration-(--duree-etat) ease-out',
              deplie && 'rotate-90'
            )}
          />
          {libelle}
        </button>
      )}
      {visibles.length > 0 && (
        <ol id={idListe} aria-label="Actions de l'agent" className="mt-1 space-y-0.5">
          {visibles.map((action) => {
            const { icone: Icone, mot, classes } = PRESENTATION[action.etat]
            return (
              <li
                key={action.id}
                className="fondu flex min-w-0 items-center gap-2 text-petite leading-6 text-texte-doux"
              >
                <Icone
                  aria-hidden="true"
                  className={cn('size-3.5 shrink-0', classes)}
                  strokeWidth={1.75}
                />
                <span className="truncate" title={action.resume}>
                  {action.resume}
                </span>
                {mot && <span className={cn('shrink-0', classes)}>· {mot}</span>}
                {action.etat === 'en_cours' && <span className="sr-only">(en cours)</span>}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
