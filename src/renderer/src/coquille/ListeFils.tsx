import { useMatch } from 'react-router'
import { Plus } from 'lucide-react'
import type { Fil } from '@shared/contrat'
import { BarriereErreur } from '@renderer/components/BarriereErreur'
import { LigneFil } from './LigneFil'

/** Les fils d'un projet ou d'un espace déplié ; vide, de quoi ouvrir le premier. */
export function ListeFils({
  id,
  fils,
  maintenant,
  onPremier
}: {
  id: string
  fils: Fil[]
  maintenant: number
  onPremier(): void
}): React.JSX.Element {
  const filOuvert = useMatch('/fil/:filId')?.params.filId
  return (
    <div id={id} className="fondu">
      {fils.length > 0 ? (
        <ul className="mt-px space-y-px">
          {fils.map((fil) => (
            <BarriereErreur key={fil.id} zone="Ce fil" compacte element="li">
              <LigneFil
                fil={fil}
                maintenant={maintenant}
                ouvert={fil.id === filOuvert}
                filOuvert={filOuvert}
              />
            </BarriereErreur>
          ))}
        </ul>
      ) : (
        <button
          type="button"
          onClick={onPremier}
          className="mt-px flex h-8 w-full items-center gap-2 rounded-md pl-8 text-left text-petite text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol-page hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
        >
          <Plus aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
          Ouvrir un premier fil
        </button>
      )}
    </div>
  )
}
