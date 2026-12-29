import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { nomDuFichier, useImageLocale } from '@renderer/lib/image-locale'

const BOUTON_FLECHE =
  'absolute top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-bordure bg-surface text-texte shadow-calque transition-colors duration-(--duree-etat) hover:bg-fond-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert'

interface Proprietes {
  /** Les images citées par le message, dans l'ordre. */
  chemins: readonly string[]
  /** Position dans `chemins` de l'image ouverte, `null` quand la visionneuse est fermée. */
  ouverte: number | null
  onChanger: (position: number | null) => void
  /** À la place du nom du fichier. */
  titre?: string
}

/** Visionneuse d'images du disque, lues par le moteur (la fenêtre n'a pas accès aux fichiers). */
export function VisionneuseImages({
  chemins,
  ouverte,
  onChanger,
  titre
}: Proprietes): React.JSX.Element {
  const chemin = ouverte === null ? null : (chemins[ouverte] ?? null)
  const resultat = useImageLocale(chemin)
  const nom = titre ?? (chemin ? nomDuFichier(chemin) : '')
  const position = ouverte ?? 0
  const aller = (pas: number): void => onChanger((position + pas + chemins.length) % chemins.length)

  return (
    <Dialog open={chemin !== null} onOpenChange={(ouvert) => !ouvert && onChanger(null)}>
      {/* `w-max` : centrée par `left: 50%`, une modale en `w-auto` s'arrête à la moitié de la fenêtre. */}
      <DialogContent
        className="w-max min-w-80 max-w-[calc(100vw-4rem)] gap-3 sm:max-w-[calc(100vw-4rem)]"
        onKeyDown={(evenement) => {
          if (chemins.length < 2) return
          if (evenement.key === 'ArrowLeft') aller(-1)
          if (evenement.key === 'ArrowRight') aller(1)
        }}
      >
        <DialogTitle className="truncate pr-10" title={titre ?? chemin ?? undefined}>
          {nom}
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
              alt={nom}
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
