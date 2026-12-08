import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { Ellipsis, Trash2 } from 'lucide-react'
import type { ActiviteAgent, Fil } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { Confirmation } from '@renderer/components/Confirmation'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { dateRelative } from '@renderer/lib/dates'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentDuFil, etatDe, occupeDansLeFil } from '@renderer/moteur/selecteurs'

const ACTIVITE_DANS_LE_FIL: Record<Exclude<ActiviteAgent, 'libre'>, string> = {
  travaille: 'travaille…',
  en_reunion: 'en réunion',
  attend_accord: 'attend votre accord'
}

interface ProprietesLigneFil {
  fil: Fil
  maintenant: number
  ouvert: boolean
}

export function LigneFil({ fil, maintenant, ouvert }: ProprietesLigneFil): React.JSX.Element {
  const { equipe, etats, actions } = useMoteur()
  const navigate = useNavigate()
  const [confirmation, setConfirmation] = useState(false)
  const agent = agentDuFil(equipe, fil)
  const etat = etatDe(etats, agent?.id)
  // Ce que l'agent fait dans ce fil ; occupé ailleurs, il y est libre.
  const activiteIci = occupeDansLeFil(etat, fil.id) ? etat.activite : 'libre'

  async function supprimer(): Promise<void> {
    await actions.supprimerFil(fil.id)
    if (ouvert) navigate('/')
  }

  return (
    <li className="group/fil relative">
      <NavLink
        to={`/fil/${fil.id}`}
        draggable={false}
        className={cn(
          'flex items-center gap-2.5 rounded-md py-1.5 pr-8 pl-6 transition-colors duration-(--duree-etat) focus-visible:outline-2 focus-visible:outline-vert',
          ouvert ? 'bg-vert-voile' : 'hover:bg-fond-survol-page'
        )}
      >
        {agent && (
          <AvatarAgent
            agent={agent}
            taille={26}
            activite={activiteIci === 'libre' ? undefined : activiteIci}
          />
        )}
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-libelle text-texte">{fil.titre}</span>
          <span
            className={cn(
              'mt-0.5 block truncate text-petite',
              activiteIci === 'attend_accord'
                ? 'font-medium text-attention-texte'
                : 'text-texte-doux'
            )}
          >
            {agent?.nom ?? 'Agent retiré'}
            {' · '}
            {activiteIci === 'libre'
              ? dateRelative(fil.modifieLe, maintenant)
              : ACTIVITE_DANS_LE_FIL[activiteIci]}
          </span>
        </span>
      </NavLink>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            className="absolute top-1/2 right-1 size-7 -translate-y-1/2 opacity-0 transition-opacity duration-(--duree-etat) group-hover/fil:opacity-100 hover:bg-surface focus-visible:opacity-100 data-[state=open]:bg-surface data-[state=open]:opacity-100"
            aria-label={`Actions du fil ${fil.titre}`}
          >
            <Ellipsis strokeWidth={1.75} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirmation(true)}>
            <Trash2 strokeWidth={1.75} />
            Supprimer le fil
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Confirmation
        ouverte={confirmation}
        onOuvertureChange={setConfirmation}
        titre={`Supprimer le fil « ${fil.titre} » ?`}
        description="La conversation est effacée de l'application. Les fichiers du projet ne sont pas touchés."
        libelleAction="Supprimer le fil"
        onConfirmer={supprimer}
      />
    </li>
  )
}
