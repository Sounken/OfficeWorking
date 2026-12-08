import { EnTetePage } from '@renderer/components/EnTetePage'
import { BlocAujourdhui } from './BlocAujourdhui'
import { BlocLimites } from './BlocLimites'
import { BlocSeptJours } from './BlocSeptJours'
import { BlocEfficacite } from './BlocEfficacite'
import { useConsommation, useEfficacite, useMachine, useQuotas } from './lecture'
import { RepereMachine } from './RepereMachine'
import { BlocParAgent, BlocParModele } from './RepartitionDuJour'

/** Ce que l'équipe consomme, d'un coup d'œil. Deux rangées : la consommation et les limites,
 *  puis le détail du jour ; l'état du poste en repère dans l'en-tête. */
export function PageTableauDeBord(): React.JSX.Element {
  const consommation = useConsommation()
  const quotas = useQuotas()
  const machine = useMachine()
  const efficacite = useEfficacite()
  const synthese = consommation.donnees
  // Sans tour aujourd'hui, le détail du jour n'a rien à dire : sa rangée disparaît.
  const detailDuJour = synthese !== null && synthese.parAgent.length > 0

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-[1080px] flex-col gap-4 px-10 py-8">
        <EnTetePage
          className="cascade-page"
          titre="Tableau de bord"
          description="Ce que l'équipe consomme, estimé au tarif de l'API."
          actions={<RepereMachine lecture={machine} />}
        />
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] gap-4">
          <BlocAujourdhui lecture={consommation} rang={1} />
          <BlocSeptJours lecture={consommation} rang={2} />
          <BlocLimites lecture={quotas} rang={3} />
        </div>
        {detailDuJour && (
          <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-4">
            <BlocParAgent synthese={synthese} rang={4} />
            <BlocParModele synthese={synthese} rang={5} />
          </div>
        )}
        <BlocEfficacite lecture={efficacite} rang={6} />
      </div>
    </div>
  )
}
