import type { ActiviteAgent, EtatAgent } from '@shared/contrat'
import { AnimationTravail } from '@renderer/components/AnimationTravail'
import { CLASSES_TON, TON_ACTIVITE } from '@renderer/components/statuts'
import { cn } from '@renderer/lib/utils'

const PHRASES: Record<ActiviteAgent, (nom: string) => string> = {
  libre: (nom) => `${nom} prépare sa réponse…`,
  travaille: (nom) => `${nom} travaille…`,
  en_reunion: (nom) => `${nom} est en réunion…`,
  attend_accord: (nom) => `${nom} attend votre accord…`
}

/** Ligne discrète sous une réponse qui s'écrit : ce que l'agent fait en ce moment. */
export function LigneTravail({ nom, etat }: { nom: string; etat: EtatAgent }): React.JSX.Element {
  return (
    <p className="fondu mt-2 flex min-w-0 items-center gap-2 text-petite text-texte-doux">
      {etat.activite === 'attend_accord' ? (
        <span
          aria-hidden="true"
          className={cn(
            'respiration size-1.5 shrink-0 rounded-full',
            CLASSES_TON[TON_ACTIVITE[etat.activite]].point
          )}
        />
      ) : (
        <AnimationTravail />
      )}
      <span className="shrink-0">{PHRASES[etat.activite](nom)}</span>
      {etat.detail && (
        <span className="truncate text-texte-pale">
          <span aria-hidden="true">· </span>
          {etat.detail}
        </span>
      )}
    </p>
  )
}
