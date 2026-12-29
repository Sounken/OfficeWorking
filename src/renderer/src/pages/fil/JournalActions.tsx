import { useId, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import type { Action } from '@shared/contrat'
import { VignetteImage } from '@renderer/components/VignetteImage'
import { VisionneuseImages } from '@renderer/components/VisionneuseImages'
import { compter } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { BlocCommande } from './BlocCommande'
import { estCommande, PRESENTATION_ETAT } from './etat-action'
import { phraseDuTour } from './resume-tour'

/** Pendant le travail, les dernières actions restent visibles ; le reste se replie. */
const VISIBLES_PENDANT_LE_TRAVAIL = 3

/** Les dernières actions, et la dernière image vue même un peu plus ancienne : l'utilisateur doit
 *  avoir le temps d'y repérer un défaut et de le dire. */
function actionsDuMoment(actions: Action[]): Action[] {
  const debut = actions.length - VISIBLES_PENDANT_LE_TRAVAIL
  const derniereImage = actions.findLastIndex(({ images }) => images)
  return actions.filter((_, rang) => rang >= debut || rang === derniereImage)
}

interface ProprietesJournalActions {
  actions: Action[]
  /** La réponse s'écrit encore. */
  enCours: boolean
}

/** Les outils appelés par l'agent pendant un tour, une ligne chacun. */
export function JournalActions({ actions, enCours }: ProprietesJournalActions): React.JSX.Element {
  const [deplie, setDeplie] = useState(false)
  const [visionneuse, setVisionneuse] = useState<{
    images: string[]
    titre: string
    position: number
  } | null>(null)
  const idListe = useId()
  const visibles = deplie ? actions : enCours ? actionsDuMoment(actions) : []
  const masquees = actions.length - visibles.length
  const echecs = actions.filter(
    (action) => action.etat === 'refusee' || action.etat === 'en_erreur'
  )

  let libelle: string
  if (deplie) libelle = 'Replier les actions'
  else if (enCours) libelle = compter(masquees, 'action précédente', 'actions précédentes')
  else
    libelle =
      (phraseDuTour(actions) ?? compter(actions.length, 'action', 'actions')) +
      (echecs.length > 0 ? ` · ${compter(echecs.length, 'échec', 'échecs')}` : '')

  return (
    <div className="my-2">
      {(masquees > 0 || deplie) && (
        <button
          type="button"
          aria-expanded={deplie}
          aria-controls={idListe}
          onClick={() => setDeplie(!deplie)}
          className="group/journal -ml-1 flex max-w-full items-center gap-1 rounded-md px-1 py-0.5 text-left text-libelle text-texte-pale transition-colors duration-(--duree-etat) hover:text-texte-doux focus-visible:outline-2 focus-visible:outline-vert"
        >
          <span className="min-w-0 truncate">{libelle}</span>
          <ChevronRight
            aria-hidden="true"
            className={cn(
              'size-3.5 shrink-0 opacity-60 transition-transform duration-(--duree-etat) ease-out group-hover/journal:opacity-100',
              deplie && 'rotate-90'
            )}
          />
        </button>
      )}
      {visibles.length > 0 && (
        <ol id={idListe} aria-label="Actions de l'agent" className="mt-1 space-y-0.5">
          {visibles.map((action) => {
            // Une commande se relit en entier (IN, OUT) ; un fil écrit avant n'en a pas le détail.
            if (estCommande(action)) {
              return (
                <li key={action.id} className="min-w-0">
                  <BlocCommande action={action} />
                </li>
              )
            }
            const { icone: Icone, mot, classes } = PRESENTATION_ETAT[action.etat]
            const { images } = action
            return (
              <li key={action.id} className="fondu text-petite leading-6 text-texte-doux">
                <div className="flex min-w-0 items-center gap-2">
                  <Icone
                    aria-hidden="true"
                    className={cn('size-3.5 shrink-0', classes)}
                    strokeWidth={1.75}
                  />
                  {images ? (
                    <button
                      type="button"
                      title={`Voir l'image : ${action.resume}`}
                      onClick={() => setVisionneuse({ images, titre: action.resume, position: 0 })}
                      className="cursor-zoom-in truncate rounded-sm underline decoration-bordure-forte underline-offset-3 transition-colors duration-(--duree-etat) hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
                    >
                      {action.resume}
                    </button>
                  ) : (
                    <span className="truncate" title={action.resume}>
                      {action.resume}
                    </span>
                  )}
                  {mot && <span className={cn('shrink-0', classes)}>· {mot}</span>}
                  {action.etat === 'en_cours' && <span className="sr-only">(en cours)</span>}
                </div>
                {images && enCours && (
                  <div className="my-1 ml-5.5 flex flex-wrap gap-2">
                    {images.map((image, position) => (
                      <VignetteImage
                        key={image}
                        chemin={image}
                        legende={action.resume}
                        onAgrandir={() =>
                          setVisionneuse({ images, titre: action.resume, position })
                        }
                      />
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
      <VisionneuseImages
        chemins={visionneuse?.images ?? []}
        ouverte={visionneuse?.position ?? null}
        titre={visionneuse?.titre}
        onChanger={(position) =>
          setVisionneuse(visionneuse && position !== null ? { ...visionneuse, position } : null)
        }
      />
    </div>
  )
}
