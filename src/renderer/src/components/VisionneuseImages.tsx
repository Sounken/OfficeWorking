import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ResultatImage } from '@shared/contrat'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { messageErreur } from '@renderer/lib/erreurs'

type Chargement = { chemin: string; resultat: ResultatImage | null }

function nomDuFichier(chemin: string): string {
  return chemin.slice(chemin.lastIndexOf('\\') + 1)
}

const BOUTON_FLECHE =
  'absolute top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-bordure bg-surface text-texte shadow-calque transition-colors duration-(--duree-etat) hover:bg-fond-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert'

interface Proprietes {
  /** Les images citées par le message, dans l'ordre. */
  chemins: readonly string[]
  /** Position dans `chemins` de l'image ouverte, `null` quand la visionneuse est fermée. */
  ouverte: number | null
  onChanger: (position: number | null) => void
}

/** Visionneuse d'images du disque, lues par le moteur (la fenêtre n'a pas accès aux fichiers). */
export function VisionneuseImages({ chemins, ouverte, onChanger }: Proprietes): React.JSX.Element {
  const chemin = ouverte === null ? null : (chemins[ouverte] ?? null)
  const [charge, setCharge] = useState<Chargement | null>(null)

  useEffect(() => {
    if (chemin === null) return
    // La réponse d'une image déjà quittée est ignorée.
    let actif = true
    window.bureau.fichiers.lireImage(chemin).then(
      (resultat) => {
        if (actif) setCharge({ chemin, resultat })
      },
      (erreur: unknown) => {
        if (actif)
          setCharge({ chemin, resultat: { reussi: false, message: messageErreur(erreur) } })
      }
    )
    return () => {
      actif = false
    }
  }, [chemin])

  // L'état dérivé se calcule au rendu : une réponse qui n'est pas celle de l'image affichée
  // vaut « en chargement ».
  const resultat = charge?.chemin === chemin ? charge.resultat : null
  const position = ouverte ?? 0
  const aller = (pas: number): void => onChanger((position + pas + chemins.length) % chemins.length)

  return (
    <Dialog open={chemin !== null} onOpenChange={(ouvert) => !ouvert && onChanger(null)}>
      <DialogContent
        className="w-auto min-w-80 max-w-[calc(100vw-4rem)] gap-3 sm:max-w-[calc(100vw-4rem)]"
        onKeyDown={(evenement) => {
          if (chemins.length < 2) return
          if (evenement.key === 'ArrowLeft') aller(-1)
          if (evenement.key === 'ArrowRight') aller(1)
        }}
      >
        <DialogTitle className="truncate pr-10" title={chemin ?? undefined}>
          {chemin ? nomDuFichier(chemin) : ''}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Image {position + 1} sur {chemins.length}.
        </DialogDescription>
        <div className="relative flex min-h-24 items-center justify-center">
          {resultat === null && <p className="text-libelle text-texte-doux">Chargement…</p>}
          {resultat?.reussi === false && (
            <p
              role="alert"
              className="max-w-prose text-libelle text-danger [overflow-wrap:anywhere]"
            >
              {resultat.message}
            </p>
          )}
          {resultat?.reussi === true && (
            <img
              src={resultat.adresse}
              alt={chemin ? nomDuFichier(chemin) : ''}
              className="max-h-[calc(100vh-10rem)] max-w-full rounded-md object-contain"
            />
          )}
          {chemins.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Image précédente"
                onClick={() => aller(-1)}
                className={`${BOUTON_FLECHE} left-2`}
              >
                <ChevronLeft aria-hidden="true" className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Image suivante"
                onClick={() => aller(1)}
                className={`${BOUTON_FLECHE} right-2`}
              >
                <ChevronRight aria-hidden="true" className="size-4" />
              </button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
