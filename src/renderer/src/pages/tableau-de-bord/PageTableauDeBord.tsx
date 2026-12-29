import { EnTetePage } from '@renderer/components/EnTetePage'
import { BlocAujourdhui } from './BlocAujourdhui'
import { BlocCalendrier } from './BlocCalendrier'
import { BlocLimites } from './BlocLimites'
import { BlocSeptJours } from './BlocSeptJours'
import { BlocEfficacite } from './BlocEfficacite'
import { useConsommation, useContributions, useEfficacite, useMachine, useQuotas } from './lecture'
import { RepereMachine } from './RepereMachine'
import { BlocParAgent, BlocParModele } from './RepartitionDuJour'

/** Ce que l'équipe consomme, d'un coup d'œil. Deux rangées : la consommation et les limites,
 *  puis le détail du jour ; l'état du poste en repère dans l'en-tête.
 *
 *  Sous la première rangée, le calendrier des contributions de l'année.
 *
 *  Les grilles suivent la largeur de la page (requêtes de conteneur), pas celle de la fenêtre :
 *  la colonne de gauche en prend une part. Étroit, une carte par ligne ; moyen, deux ; large,
 *  la disposition complète. */
export function PageTableauDeBord(): React.JSX.Element {
  const consommation = useConsommation()
  const quotas = useQuotas()
  const machine = useMachine()
  const efficacite = useEfficacite()
  const contributions = useContributions()
  const synthese = consommation.donnees
  // Sans tour aujourd'hui, le détail du jour n'a rien à dire : sa rangée disparaît.
  const detailDuJour = synthese !== null && synthese.parAgent.length > 0

  return (
    <div className="h-full overflow-y-auto">
      <div className="@container mx-auto flex max-w-[1440px] flex-col gap-4 px-8 pt-4 pb-8">
        <EnTetePage
          className="cascade-page flex-wrap gap-y-3"
          titre="Tableau de bord"
          description="Ce que l'équipe consomme, estimé au tarif de l'API."
          actions={<RepereMachine lecture={machine} />}
        />
        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)]">
          <BlocAujourdhui lecture={consommation} rang={1} />
          <BlocSeptJours lecture={consommation} rang={2} />
          <BlocLimites lecture={quotas} rang={3} className="@2xl:col-span-2 @5xl:col-span-1" />
        </div>
        <BlocCalendrier lecture={contributions} rang={4} />
        {detailDuJour && (
          <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <BlocParAgent synthese={synthese} rang={5} />
            <BlocParModele synthese={synthese} rang={6} />
          </div>
        )}
        <BlocEfficacite lecture={efficacite} rang={7} />
      </div>
    </div>
  )
}
