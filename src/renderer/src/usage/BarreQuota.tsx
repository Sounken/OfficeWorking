import type { Quota } from '@shared/contrat'
import { formaterPourcentage } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { tonQuota, type TonQuota } from './ton-quota'

const FOND_DU_TON: Record<TonQuota, string> = {
  normal: 'bg-anis',
  attention: 'bg-attention-point',
  danger: 'bg-danger-point'
}

interface ProprietesBarreQuota {
  quota: Quota
  className?: string
}

/** La part utilisée d'une limite, en barre. Le libellé et le chiffre s'écrivent à côté. */
export function BarreQuota({ quota, className }: ProprietesBarreQuota): React.JSX.Element {
  return (
    <div
      role="progressbar"
      aria-label={`Limite de ${quota.libelle}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(quota.pourcentage)}
      aria-valuetext={`${formaterPourcentage(quota.pourcentage)} utilisés`}
      className={cn('h-1.5 overflow-hidden rounded-full bg-bordure', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-500 ease-out',
          FOND_DU_TON[tonQuota(quota.pourcentage)]
        )}
        style={{ width: `${quota.pourcentage}%` }}
      />
    </div>
  )
}
