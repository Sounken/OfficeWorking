import type { Quota } from '@shared/contrat'
import { dateComplete, echeance, useMaintenant } from '@renderer/lib/dates'
import { formaterPourcentage } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { BarreQuota } from '@renderer/usage/BarreQuota'
import { tonQuota, type TonQuota } from '@renderer/usage/ton-quota'
import { Carte, ContenuLecture, Squelette } from './Carte'
import type { Lecture } from './lecture'

// Classes écrites en entier pour que Tailwind les trouve. Le chiffre prend le ton de la barre :
// la couleur ne porte pas seule l'alerte, le pourcentage reste écrit.
const TEXTE_DU_TON: Record<TonQuota, string> = {
  normal: 'text-texte',
  attention: 'text-attention-texte',
  danger: 'text-danger-texte'
}

/** Part utilisée de chaque limite de l'abonnement, et quand elle repart de zéro. */
export function BlocLimites({
  lecture,
  rang,
  className
}: {
  lecture: Lecture<Quota[]>
  rang: number
  className?: string
}): React.JSX.Element {
  return (
    <Carte titre="Limites de l'abonnement" rang={rang} className={className}>
      <ContenuLecture
        lecture={lecture}
        objet="L'état des limites"
        squelette={
          <div className="space-y-4 pt-1">
            <Squelette className="h-11 w-full" />
            <Squelette className="h-11 w-full" />
          </div>
        }
      >
        {(quotas) =>
          quotas.length === 0 ? (
            <p className="px-4 pb-4 text-pretty text-texte-doux">
              Claude Code les communique pendant un tour : elles apparaîtront après le prochain
              échange avec un agent.
            </p>
          ) : (
            // Les jauges se rangent côte à côte dès qu'il y a la place (carte en pleine largeur).
            <ul className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(220px,1fr))] content-start gap-x-8 gap-y-4 overflow-y-auto px-4 pb-4">
              {quotas.map((quota) => (
                <JaugeLimite key={quota.cle} quota={quota} />
              ))}
            </ul>
          )
        }
      </ContenuLecture>
    </Carte>
  )
}

function JaugeLimite({ quota }: { quota: Quota }): React.JSX.Element {
  const maintenant = useMaintenant()

  return (
    <li>
      <div className="flex items-baseline justify-between gap-2">
        {/* Le libellé passe à la ligne plutôt que d'être coupé : « 7 jours (Opus…) » compte. */}
        <span className="min-w-0 text-libelle font-medium text-pretty text-texte">
          {quota.libelle}
        </span>
        <span
          className={cn(
            'shrink-0 text-sous-titre font-semibold tabular-nums',
            TEXTE_DU_TON[tonQuota(quota.pourcentage)]
          )}
        >
          {formaterPourcentage(quota.pourcentage)}
        </span>
      </div>
      <BarreQuota quota={quota} className="mt-2" />
      {quota.remiseAZero && (
        <p className="mt-1 text-petite text-texte-doux" title={dateComplete(quota.remiseAZero)}>
          Remise à zéro {echeance(quota.remiseAZero, maintenant)}
        </p>
      )}
    </li>
  )
}
