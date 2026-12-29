import { NavLink } from 'react-router'
import { Check, CircleAlert, CircleSlash, type LucideIcon } from 'lucide-react'
import type { EtatMission, Mission } from '@shared/contrat'
import { AnimationTravail } from '@renderer/components/AnimationTravail'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'

/** Sans icône : la grille animée du travail en cours. */
const ETATS: Record<EtatMission, { icone: LucideIcon | null; libelle: string; classes?: string }> =
  {
    en_cours: { icone: null, libelle: 'en cours' },
    livree: { icone: Check, libelle: 'livrée', classes: 'text-texte-pale' },
    echouee: { icone: CircleAlert, libelle: 'échouée', classes: 'text-danger-texte' },
    interrompue: { icone: CircleSlash, libelle: 'interrompue', classes: 'text-attention-texte' }
  }

/** Les missions parties d'un fil, en arbre sous lui, comme les sous-tâches de Raycast Agents. Une
 *  ligne ouvre le fil où l'agent travaille. */
export function SousFils({
  missions,
  filOuvert
}: {
  missions: Mission[]
  filOuvert: string | undefined
}): React.JSX.Element | null {
  const { equipe } = useMoteur()
  if (missions.length === 0) return null
  return (
    <ul aria-label="Missions de ce fil" className="ml-8">
      {missions.map((mission, rang) => {
        const agent = agentParId(equipe, mission.agentId)
        const { icone: Icone, libelle, classes } = ETATS[mission.etat]
        const description = `${agent?.nom ?? 'Agent retiré'} · mission ${libelle}`
        return (
          <li key={mission.id} className="relative pl-3">
            {/* Le trait de l'arbre : il descend jusqu'à la dernière mission, et s'y arrête. */}
            <span
              aria-hidden="true"
              className={cn(
                'absolute left-0 w-2.5 border-l border-bordure-forte',
                rang === missions.length - 1
                  ? 'top-0 h-1/2 rounded-bl-xs border-b'
                  : 'inset-y-0 after:absolute after:top-1/2 after:left-0 after:w-2.5 after:border-b after:border-bordure-forte'
              )}
            />
            <NavLink
              to={`/fil/${mission.filId}`}
              draggable={false}
              title={description}
              className={cn(
                'flex h-7 items-center gap-2 rounded-md pr-2 pl-2 text-petite transition-colors duration-(--duree-etat) focus-visible:outline-2 focus-visible:outline-vert',
                mission.filId === filOuvert
                  ? 'bg-vert-voile text-texte'
                  : 'text-texte-doux hover:bg-fond-survol-page hover:text-texte'
              )}
            >
              {Icone ? (
                <Icone
                  aria-hidden="true"
                  className={cn('size-3.5 shrink-0', classes)}
                  strokeWidth={1.75}
                />
              ) : (
                <AnimationTravail />
              )}
              <span className="min-w-0 flex-1 truncate">{mission.titre}</span>
              <span className="sr-only">, {description}</span>
              {agent && <AvatarAgent agent={agent} taille={16} />}
            </NavLink>
          </li>
        )
      })}
    </ul>
  )
}
