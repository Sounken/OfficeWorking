import { useId } from 'react'
import type { EtatMachine } from '@shared/contrat'
import { Button } from '@renderer/components/ui/button'
import { formaterGo, formaterPourcentage } from '@renderer/lib/format'
import type { Lecture } from './lecture'

/** L'état du poste, en repère discret dans l'en-tête de la page : ce n'est pas le sujet. */
export function RepereMachine({ lecture }: { lecture: Lecture<EtatMachine> }): React.JSX.Element {
  const idTitre = useId()
  const machine = lecture.donnees

  return (
    <section aria-labelledby={idTitre} className="text-right">
      <h2
        id={idTitre}
        className="text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase"
      >
        Ce poste
        {machine && (
          <span className="tracking-normal normal-case">
            <span aria-hidden="true"> · </span>
            {machine.nom}
          </span>
        )}
      </h2>
      {machine === null && lecture.erreur !== null ? (
        <p role="alert" className="mt-1 flex items-center justify-end gap-2 text-petite">
          <span className="text-danger-texte">L&apos;état du poste n&apos;a pas pu être lu.</span>
          <Button variant="outline" size="xs" onClick={lecture.reessayer}>
            Réessayer
          </Button>
        </p>
      ) : (
        <dl className="mt-1 flex flex-wrap items-baseline justify-end gap-x-4 gap-y-1 text-libelle">
          <Mesure
            libelle="Processeur"
            valeur={machine && formaterPourcentage(machine.processeurPourcent)}
          />
          <Mesure
            libelle="Mémoire"
            valeur={
              machine &&
              `${formaterPourcentage(machine.memoirePourcent)} de ${formaterGo(machine.memoireTotaleGo)}`
            }
          />
          <Mesure
            libelle="Disque"
            valeur={machine && `${formaterGo(machine.disqueLibreGo)} libres`}
          />
        </dl>
      )}
      {machine !== null && lecture.erreur !== null && (
        <p role="alert" className="mt-0.5 text-petite text-danger-texte">
          Ces mesures ne sont plus à jour : la dernière lecture a échoué.
        </p>
      )}
    </section>
  )
}

function Mesure({
  libelle,
  valeur
}: {
  libelle: string
  valeur: string | null
}): React.JSX.Element {
  return (
    <div className="flex items-baseline gap-1.5 whitespace-nowrap">
      <dt className="text-texte-doux">{libelle}</dt>
      {/* Tiret pendant la première lecture : la ligne garde sa place. */}
      <dd className="font-medium text-texte tabular-nums">{valeur ?? '–'}</dd>
    </div>
  )
}
