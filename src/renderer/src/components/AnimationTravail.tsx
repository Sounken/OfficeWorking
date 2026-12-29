import { cn } from '@renderer/lib/utils'

/** Petite grille de neuf points qui s'allument en vague : un agent travaille ici. Décorative : le
 *  texte voisin dit l'état. La vague est dans `jetons.css` (`.grille-travail`). */
export function AnimationTravail({ className }: { className?: string }): React.JSX.Element {
  return (
    <span aria-hidden="true" className={cn('grille-travail shrink-0 text-vert', className)}>
      {Array.from({ length: 9 }, (_, rang) => (
        <span key={rang} />
      ))}
    </span>
  )
}
