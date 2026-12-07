import { CLE_QUOTA_CINQ_HEURES } from '@shared/contrat'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { echeance, useMaintenant } from '@renderer/lib/dates'
import { formaterPourcentage } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { tonQuota, type TonQuota } from './ton-quota'
import { useUsage } from './useUsage'

const RAYON = 8
const CIRCONFERENCE = 2 * Math.PI * RAYON

const TRAIT_DU_TON: Record<TonQuota, string> = {
  normal: 'stroke-anis',
  attention: 'stroke-attention-point',
  danger: 'stroke-danger-point'
}

interface ProprietesRoueCinqHeures {
  onOuvrirLeDetail(): void
}

/** La part utilisée de la limite de cinq heures de l'abonnement, en roue, à portée de regard
 *  pendant qu'on écrit. Un clic ouvre le détail de l'usage. */
export function RoueCinqHeures({
  onOuvrirLeDetail
}: ProprietesRoueCinqHeures): React.JSX.Element | null {
  const lecture = useUsage()
  const maintenant = useMaintenant()
  // Une lecture en échec se dit dans le bloc « Usage » de la colonne, pas ici.
  if (lecture.etat !== 'pret') return null

  const quota = lecture.usage.quotas.find(({ cle }) => cle === CLE_QUOTA_CINQ_HEURES)
  const part = quota ? formaterPourcentage(quota.pourcentage) : null
  const libelle = part
    ? `Limite de 5 heures : ${part} utilisés`
    : 'Limite de 5 heures : connue au prochain tour'

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`${libelle}. Ouvrir le détail de l'usage`}
          onClick={onOuvrirLeDetail}
          className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-petite text-texte-doux tabular-nums transition-colors duration-(--duree-etat) hover:bg-fond-survol hover:text-texte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5 -rotate-90">
            <circle
              cx="10"
              cy="10"
              r={RAYON}
              fill="none"
              strokeWidth="2.5"
              className="stroke-bordure"
            />
            {quota && (
              <circle
                cx="10"
                cy="10"
                r={RAYON}
                fill="none"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={CIRCONFERENCE}
                strokeDashoffset={CIRCONFERENCE * (1 - quota.pourcentage / 100)}
                className={cn(
                  'transition-[stroke-dashoffset] duration-500 ease-out',
                  TRAIT_DU_TON[tonQuota(quota.pourcentage)]
                )}
              />
            )}
          </svg>
          {part ?? '—'}
        </button>
      </TooltipTrigger>
      <TooltipContent>
        {libelle}
        {quota?.remiseAZero && (
          <>
            <br />
            Remise à zéro {echeance(quota.remiseAZero, maintenant)}
          </>
        )}
      </TooltipContent>
    </Tooltip>
  )
}
