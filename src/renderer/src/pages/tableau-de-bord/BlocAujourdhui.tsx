import type { SyntheseConsommation } from '@shared/contrat'
import { formaterMontant, formaterNombreJetons } from '@renderer/lib/format'
import { Carte, ContenuLecture, Squelette, ValeurForte } from './Carte'
import type { Lecture } from './lecture'

/** Coût et jetons du jour, en valeurs fortes. */
export function BlocAujourdhui({
  lecture,
  rang
}: {
  lecture: Lecture<SyntheseConsommation>
  rang: number
}): React.JSX.Element {
  return (
    <Carte titre="Aujourd'hui" rang={rang}>
      <ContenuLecture
        lecture={lecture}
        objet="Le coût du jour"
        squelette={
          <div className="space-y-4 pt-1">
            <Squelette className="h-[52px] w-32" />
            <Squelette className="h-[52px] w-28" />
          </div>
        }
      >
        {({ aujourdhui }) => (
          <div className="flex flex-1 flex-col gap-4 px-4 pb-4">
            <ValeurForte
              principale
              libelle="Coût"
              valeur={formaterMontant(aujourdhui.coutUsd)}
              unite="$"
            />
            <ValeurForte
              libelle="Jetons"
              valeur={formaterNombreJetons(aujourdhui.jetons)}
              unite="jetons"
            />
            <p className="mt-auto text-petite text-pretty text-texte-pale">
              {aujourdhui.jetons === 0 && 'Aucun échange aujourd’hui. '}
              Équivalent au tarif de l&apos;API, non facturé.
            </p>
          </div>
        )}
      </ContenuLecture>
    </Carte>
  )
}
