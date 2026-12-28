import { useMatch, useNavigate } from 'react-router'
import { UserPlus } from 'lucide-react'
import { AGENT_TRANSVERSE_ID } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { SIGNAUX } from '@renderer/components/signaux-fil'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { signalDuFil, useFilsLus } from '@renderer/moteur/fils-lus'
import { etatDe, occupeDansLeFil } from '@renderer/moteur/selecteurs'
import { useMisesAJourEquipe } from '@renderer/pages/equipe/useMisesAJourEquipe'
import { useFilTransverse } from './useFilTransverse'

const LIGNE =
  'flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-libelle font-medium transition-colors duration-(--duree-etat) focus-visible:outline-2 focus-visible:outline-vert'

/** En tête des projets : le fil où l'on parle de tous à la fois. Tant que son agent est proposé
 *  sans être dans l'équipe, la ligne mène à la page Équipe ; refusé ou supprimé, elle disparaît. */
export function EntreeTransverse(): React.JSX.Element | null {
  const { etats } = useMoteur()
  const { agent, fil, ouvrir } = useFilTransverse()
  const { misesAJour } = useMisesAJourEquipe()
  const lus = useFilsLus()
  const navigate = useNavigate()
  const filOuvert = useMatch('/fil/:filId')?.params.filId

  if (!agent) {
    const propose = misesAJour.find((miseAJour) => miseAJour.agentId === AGENT_TRANSVERSE_ID)
    if (!propose) return null
    return (
      <button
        type="button"
        onClick={() => navigate('/equipe')}
        title={`Ajoutez ${propose.nom} à l'équipe pour parler de tous vos projets à la fois`}
        className={cn(LIGNE, 'text-texte-doux hover:bg-fond-survol-page hover:text-texte')}
      >
        <UserPlus aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
        <span className="truncate">Tous les projets : ajouter {propose.nom}</span>
      </button>
    )
  }

  const ouvert = fil !== undefined && fil.id === filOuvert
  const etat = etatDe(etats, agent.id)
  const signal = fil ? signalDuFil(fil, etats, lus, filOuvert) : null
  return (
    <button
      type="button"
      onClick={() => void ouvrir()}
      aria-current={ouvert ? 'page' : undefined}
      title={`Parler avec ${agent.nom} de ce qui est ouvert dans tous les projets`}
      className={cn(LIGNE, 'text-texte', ouvert ? 'bg-vert-voile' : 'hover:bg-fond-survol-page')}
    >
      <AvatarAgent
        agent={agent}
        taille={20}
        activite={fil && occupeDansLeFil(etat, fil.id) ? etat.activite : undefined}
      />
      <span className="min-w-0 flex-1 truncate">Tous les projets</span>
      {signal && (
        <span
          title={SIGNAUX[signal].libelle}
          className={cn('fondu mr-1 size-2 shrink-0 rounded-full', SIGNAUX[signal].point)}
        >
          <span className="sr-only">, {SIGNAUX[signal].libelle}</span>
        </span>
      )}
    </button>
  )
}
