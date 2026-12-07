import { useCallback } from 'react'
import { FileText, X } from 'lucide-react'
import { formaterTaille } from '@renderer/lib/format'
import { estImageAffichable, type PieceEnAttente } from './pieces-en-attente'

interface ProprietesPiecesEnAttente {
  pieces: readonly PieceEnAttente[]
  onRetirer(cle: string): void
}

/** Les pièces prêtes à partir avec le message, chacune retirable. */
export function PiecesEnAttente({
  pieces,
  onRetirer
}: ProprietesPiecesEnAttente): React.JSX.Element {
  return (
    <ul aria-label="Pièces jointes à envoyer" className="flex flex-wrap gap-2 px-3 pt-3">
      {pieces.map(({ cle, fichier }) => (
        <li
          key={cle}
          className="fondu flex max-w-[260px] items-center gap-2.5 rounded-md border border-bordure bg-fond-page py-1.5 pr-1 pl-1.5"
        >
          <Apercu fichier={fichier} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-libelle text-texte" title={fichier.name}>
              {fichier.name}
            </span>
            <span className="block text-petite text-texte-pale tabular-nums">
              {formaterTaille(fichier.size)}
            </span>
          </span>
          <button
            type="button"
            aria-label={`Retirer « ${fichier.name} »`}
            title="Retirer"
            onClick={() => onRetirer(cle)}
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-vert"
          >
            <X aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Vignette d'une image, icône d'un autre fichier. */
function Apercu({ fichier }: { fichier: File }): React.JSX.Element {
  // L'adresse `blob:` retient le fichier en mémoire tant qu'elle n'est pas libérée : elle naît
  // avec l'image et part avec elle. Mémorisée, sinon chaque frappe dans le champ la referait.
  const brancherImage = useCallback(
    (image: HTMLImageElement | null) => {
      if (!image) return
      const adresse = URL.createObjectURL(fichier)
      image.src = adresse
      return () => URL.revokeObjectURL(adresse)
    },
    [fichier]
  )

  if (estImageAffichable(fichier.type)) {
    return (
      <img
        ref={brancherImage}
        alt=""
        className="size-9 shrink-0 rounded-sm border border-bordure object-cover"
      />
    )
  }
  return (
    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface text-texte-doux">
      <FileText aria-hidden="true" className="size-4" strokeWidth={1.75} />
    </span>
  )
}
