import type { ActiviteAgent, Agent } from '@shared/contrat'
import { COULEURS_TEINTE } from '@shared/teintes'
import { cn } from '@renderer/lib/utils'
import { CLASSES_TON, LIBELLES_ACTIVITE, TON_ACTIVITE } from './statuts'

interface ProprietesAvatarAgent {
  agent: Pick<Agent, 'nom' | 'teinte'>
  /** Côté du carré, en pixels. */
  taille?: number
  /** Ajoute la pastille d'état, et l'état au libellé accessible. */
  activite?: ActiviteAgent
  className?: string
}

/** Carré arrondi dans la teinte pastel de l'agent, avec son initiale. Son libellé
 *  accessible donne le prénom, puis l'activité quand elle est fournie. */
export function AvatarAgent({
  agent,
  taille = 32,
  activite,
  className
}: ProprietesAvatarAgent): React.JSX.Element {
  const couleurs = COULEURS_TEINTE[agent.teinte]
  const libelle = activite
    ? `${agent.nom}, ${LIBELLES_ACTIVITE[activite].toLowerCase()}`
    : agent.nom
  const pastille = Math.max(8, Math.round(taille * 0.3))

  return (
    <span
      role="img"
      aria-label={libelle}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center font-semibold select-none',
        className
      )}
      style={{
        width: taille,
        height: taille,
        // Le petit rayon du thème, réduit sur les petits avatars pour rester un carré.
        borderRadius: 'min(var(--rayon-petit), 28%)',
        backgroundColor: couleurs.fond,
        // Un trait à peine plus foncé que l'aplat : le carré se détache d'un fond clair.
        border: `1px solid color-mix(in srgb, ${couleurs.texte} 22%, ${couleurs.fond})`,
        color: couleurs.texte,
        fontSize: Math.round(taille * 0.42)
      }}
    >
      <span aria-hidden="true">{agent.nom.charAt(0).toLocaleUpperCase('fr-FR')}</span>
      {activite && (
        <span
          aria-hidden="true"
          className={cn(
            'absolute -right-[3px] -bottom-[3px] rounded-full ring-2 ring-surface',
            CLASSES_TON[TON_ACTIVITE[activite]].point,
            activite === 'travaille' && 'respiration'
          )}
          style={{ width: pastille, height: pastille }}
        />
      )}
    </span>
  )
}
