import { useState } from 'react'
import { Gauge } from 'lucide-react'
import { CLE_QUOTA_CINQ_HEURES } from '@shared/contrat'
import { partCinqHeures, seuilAtteint } from '@shared/alerte-consommation'
import { Button } from '@renderer/components/ui/button'
import { formaterPourcentage } from '@renderer/lib/format'
import { useMoteur } from '@renderer/moteur/contexte'
import { useUsage } from '@renderer/usage/useUsage'

/** Bande en haut du contenu quand la limite des 5 heures atteint le seuil réglé. « Masquer » la
 *  retire jusqu'à la remise à zéro de la fenêtre : elle revient alors au prochain dépassement. */
export function BandeauConsommation(): React.JSX.Element | null {
  const { reglages } = useMoteur()
  const lecture = useUsage()
  const [masqueePour, setMasqueePour] = useState<string | null>(null)
  if (lecture.etat !== 'pret') return null

  const part = partCinqHeures(lecture.usage.quotas)
  if (!seuilAtteint(part, reglages.alerteConsommationActive, reglages.alerteConsommationSeuil)) {
    return null
  }
  // La fenêtre est reconnue à sa remise à zéro ; sans elle, à son seul nom.
  const fenetre =
    lecture.usage.quotas.find((quota) => quota.cle === CLE_QUOTA_CINQ_HEURES)?.remiseAZero ??
    CLE_QUOTA_CINQ_HEURES
  if (masqueePour === fenetre) return null

  return (
    <div
      role="status"
      className="flex shrink-0 items-center justify-between gap-3 border-b border-bordure bg-attention-fond px-4 py-1.5 text-libelle text-attention-texte"
    >
      <p className="flex items-center gap-2">
        <Gauge aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
        Limite des 5 heures utilisée à {formaterPourcentage(part ?? 0)} (seuil réglé à{' '}
        {reglages.alerteConsommationSeuil} %).
      </p>
      <Button size="xs" variant="outline" onClick={() => setMasqueePour(fenetre)}>
        Masquer
      </Button>
    </div>
  )
}
