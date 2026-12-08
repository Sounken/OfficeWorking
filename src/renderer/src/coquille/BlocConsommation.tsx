import { ChartNoAxesColumn } from 'lucide-react'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { formaterCout, formaterPourcentage } from '@renderer/lib/format'
import { BarreQuota } from '@renderer/usage/BarreQuota'
import { useUsage } from '@renderer/usage/useUsage'
import { useModales } from './useModales'

/** Les limites montrées dans la colonne : les deux premières (5 heures, 7 jours). Le reste est
 *  dans le détail. */
const NOMBRE_DE_LIMITES = 2

/** Dépense du jour et limites de l'abonnement, en bas de la colonne de gauche. Le détail, par
 *  modèle et par agent, s'ouvre en modale. */
export function BlocConsommation(): React.JSX.Element | null {
  const lecture = useUsage()
  const { ouvrirUsage } = useModales()
  if (lecture.etat === 'en_cours') return null

  return (
    <section
      aria-labelledby="titre-usage"
      className="mx-3 mt-2 shrink-0 rounded-lg border border-bordure bg-surface px-3.5 py-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="titre-usage"
          className="text-entete font-semibold tracking-[0.06em] text-texte-pale uppercase"
        >
          Usage
        </h2>
        <button
          type="button"
          onClick={ouvrirUsage}
          className="-my-1 -mr-1.5 inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-petite text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
        >
          Détail
          <ChartNoAxesColumn aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
        </button>
      </div>

      {lecture.etat === 'erreur' ? (
        <MessageErreur className="mt-2">
          L&apos;usage n&apos;a pas pu être lu : {lecture.message}
        </MessageErreur>
      ) : (
        <>
          <p className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[20px] leading-none font-semibold tracking-[-0.01em] tabular-nums">
              {formaterCout(lecture.usage.consommation.aujourdhui.coutUsd)}
            </span>
            <span className="text-petite text-texte-doux">aujourd&apos;hui, au tarif API</span>
          </p>
          {lecture.usage.quotas.length > 0 && (
            <ul className="mt-3 space-y-2">
              {lecture.usage.quotas.slice(0, NOMBRE_DE_LIMITES).map((quota) => (
                <li key={quota.cle}>
                  <p className="flex items-baseline justify-between gap-2 text-petite">
                    <span className="text-texte-doux">{quota.libelle}</span>
                    <span className="tabular-nums text-texte">
                      {formaterPourcentage(quota.pourcentage)}
                    </span>
                  </p>
                  <BarreQuota quota={quota} className="mt-1 h-1" />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
