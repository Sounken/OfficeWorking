import { useEffect, useState } from 'react'
import { FileText } from 'lucide-react'
import type { PieceJointe } from '@shared/contrat'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { messageErreur } from '@renderer/lib/erreurs'
import { formaterTaille } from '@renderer/lib/format'
import { estImageAffichable } from './pieces-en-attente'

interface ProprietesPiecesDuMessage {
  filId: string
  pieces: readonly PieceJointe[]
}

/** Les pièces jointes d'un message de l'utilisateur : vignette pour une image, qui s'agrandit
 *  au clic ; nom et taille pour un autre fichier. */
export function PiecesDuMessage({ filId, pieces }: ProprietesPiecesDuMessage): React.JSX.Element {
  return (
    <ul aria-label="Pièces jointes" className="flex max-w-[82%] flex-wrap justify-end gap-2">
      {pieces.map((piece) => (
        <li key={piece.id}>
          {estImageAffichable(piece.typeMime) ? (
            <ImageJointe filId={filId} piece={piece} />
          ) : (
            <FichierJoint piece={piece} />
          )}
        </li>
      ))}
    </ul>
  )
}

type Contenu =
  { etat: 'chargement' } | { etat: 'pret'; adresse: string } | { etat: 'erreur'; message: string }

/** Adresse `blob:` du contenu de la pièce, libérée au démontage. */
function useContenuPiece(filId: string, piece: PieceJointe): Contenu {
  const [contenu, setContenu] = useState<Contenu>({ etat: 'chargement' })
  const { id, typeMime } = piece

  useEffect(() => {
    // La réponse peut arriver après le démontage : elle est alors ignorée, et l'adresse
    // n'est jamais créée.
    let actif = true
    let adresse: string | null = null
    window.bureau.fils.contenuPiece(filId, id).then(
      (octets) => {
        if (!actif) return
        // Copie de la passerelle, le tableau a son propre `ArrayBuffer`, jamais partagé :
        // le type générique ne le sait pas.
        const contenu = octets as Uint8Array<ArrayBuffer>
        adresse = URL.createObjectURL(new Blob([contenu], { type: typeMime }))
        setContenu({ etat: 'pret', adresse })
      },
      (erreur: unknown) => {
        if (actif) setContenu({ etat: 'erreur', message: messageErreur(erreur) })
      }
    )
    return () => {
      actif = false
      if (adresse) URL.revokeObjectURL(adresse)
    }
  }, [filId, id, typeMime])

  return contenu
}

function ImageJointe({ filId, piece }: { filId: string; piece: PieceJointe }): React.JSX.Element {
  const contenu = useContenuPiece(filId, piece)
  const [agrandie, setAgrandie] = useState(false)

  if (contenu.etat === 'erreur') return <FichierJoint piece={piece} erreur={contenu.message} />
  if (contenu.etat === 'chargement') {
    return (
      <span
        role="img"
        aria-label={`${piece.nom}, en chargement`}
        className="block h-24 w-32 rounded-lg border border-bordure bg-fond-page"
      />
    )
  }
  return (
    <>
      <button
        type="button"
        onClick={() => setAgrandie(true)}
        aria-label={`Agrandir l'image « ${piece.nom} »`}
        title={piece.nom}
        className="block overflow-hidden rounded-lg border border-bordure transition-[border-color] duration-(--duree-etat) hover:border-bordure-forte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
      >
        <img src={contenu.adresse} alt="" className="block max-h-40 max-w-60 object-contain" />
      </button>
      <Dialog open={agrandie} onOpenChange={setAgrandie}>
        <DialogContent className="w-auto max-w-[calc(100vw-4rem)] gap-3 sm:max-w-[calc(100vw-4rem)]">
          <DialogTitle className="truncate pr-10">{piece.nom}</DialogTitle>
          <DialogDescription className="sr-only">
            Image jointe, {formaterTaille(piece.taille)}.
          </DialogDescription>
          <img
            src={contenu.adresse}
            alt={piece.nom}
            className="max-h-[calc(100vh-10rem)] max-w-full rounded-md object-contain"
          />
        </DialogContent>
      </Dialog>
    </>
  )
}

function FichierJoint({
  piece,
  erreur
}: {
  piece: PieceJointe
  /** L'aperçu d'une image n'a pas pu se charger : la raison, en une phrase. */
  erreur?: string
}): React.JSX.Element {
  return (
    <span
      className="flex max-w-[260px] items-center gap-2.5 rounded-lg border border-bordure bg-surface py-1.5 pr-3 pl-1.5"
      title={erreur ?? piece.nom}
    >
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-sm bg-fond-page text-texte-doux">
        <FileText aria-hidden="true" className="size-4" strokeWidth={1.75} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-libelle text-texte">{piece.nom}</span>
        <span className="block text-petite text-texte-pale tabular-nums">
          {erreur ? 'Aperçu indisponible' : formaterTaille(piece.taille)}
        </span>
      </span>
    </span>
  )
}
