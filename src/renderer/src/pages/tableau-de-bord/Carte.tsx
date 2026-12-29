import type { CSSProperties, ReactNode } from 'react'
import { useId } from 'react'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'
import type { Lecture } from './lecture'

interface ProprietesCarte {
  titre: string
  /** Place dans la cascade d'entrée de la page. */
  rang: number
  /** Indication courte alignée à droite du titre. */
  aside?: ReactNode
  className?: string
  children: ReactNode
}

/** Une carte du tableau de bord : son titre, une indication à droite, le contenu dessous. */
export function Carte({
  titre,
  rang,
  aside,
  className,
  children
}: ProprietesCarte): React.JSX.Element {
  const idTitre = useId()
  return (
    <section
      aria-labelledby={idTitre}
      className={cn(
        'cascade-page flex min-w-0 flex-col rounded-lg border border-bordure bg-surface',
        className
      )}
      style={{ '--rang': rang } as CSSProperties}
    >
      {/* Carte étroite : l'indication passe sous le titre au lieu d'être coupée. */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 pt-4 pb-2">
        <h2 id={idTitre} className="font-medium text-texte">
          {titre}
        </h2>
        {aside && <div className="text-petite text-texte-doux">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

interface ProprietesContenuLecture<T> {
  lecture: Lecture<T>
  /** Ce qui n'a pas pu être lu, pour la phrase d'erreur : « Le coût du jour ». */
  objet: string
  /** Forme grise affichée pendant la première lecture, à la taille du contenu attendu. */
  squelette: ReactNode
  children: (donnees: T) => ReactNode
}

/** Le contenu d'une carte selon l'état de sa lecture : squelette, erreur avec « Réessayer »,
 *  ou les données. Une relecture qui échoue laisse les données d'avant, mais le dit. */
export function ContenuLecture<T>({
  lecture,
  objet,
  squelette,
  children
}: ProprietesContenuLecture<T>): React.JSX.Element {
  if (lecture.donnees === null && lecture.erreur !== null) {
    return (
      <div role="alert" className="flex flex-1 flex-col items-start gap-2 px-4 pb-4">
        <p className="text-libelle text-danger-texte">{objet} n&apos;a pas pu être lu.</p>
        <p className="text-petite text-texte-doux">{lecture.erreur}</p>
        <Button variant="outline" size="sm" onClick={lecture.reessayer}>
          Réessayer
        </Button>
      </div>
    )
  }
  if (lecture.donnees === null) {
    return (
      <div aria-busy="true" className="flex flex-1 flex-col px-4 pb-4">
        <span className="sr-only">Lecture en cours…</span>
        {squelette}
      </div>
    )
  }
  return (
    <>
      {children(lecture.donnees)}
      {lecture.erreur !== null && (
        <p role="alert" className="flex items-center gap-2 px-4 pb-3 text-petite text-danger-texte">
          Ces chiffres ne sont plus à jour : la dernière lecture a échoué.
          <Button variant="link" size="xs" className="h-auto px-0" onClick={lecture.reessayer}>
            Réessayer
          </Button>
        </p>
      )}
    </>
  )
}

/** Rectangle gris à la place d'un contenu qui se charge. */
export function Squelette({ className }: { className?: string }): React.JSX.Element {
  return <span aria-hidden="true" className={cn('block rounded-md bg-fond-page', className)} />
}

interface ProprietesValeurForte {
  libelle: string
  valeur: string
  unite: string
  /** La valeur qui domine la page ; une seule par écran. */
  principale?: boolean
}

/** Indicateur : libellé petit et gris au-dessus, valeur grande, unité plus petite à côté. */
export function ValeurForte({
  libelle,
  valeur,
  unite,
  principale = false
}: ProprietesValeurForte): React.JSX.Element {
  return (
    <div>
      <p className="text-libelle text-texte-doux">{libelle}</p>
      {/* Faute de place, l'unité passe sous la valeur ; la valeur ne se coupe jamais. */}
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 leading-none">
        <span
          className={cn(
            'font-semibold whitespace-nowrap text-texte tabular-nums',
            principale ? 'text-valeur' : 'text-titre'
          )}
        >
          {valeur}
        </span>
        <span className="text-libelle font-medium text-texte-doux">{unite}</span>
      </p>
    </div>
  )
}
