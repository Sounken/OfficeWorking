import { useState } from 'react'
import { useMatch, useNavigate } from 'react-router'
import { ChevronRight, Ellipsis, FolderMinus, MessageSquarePlus, Plus, Users } from 'lucide-react'
import type { Fil, Projet } from '@shared/contrat'
import { BarriereErreur } from '@renderer/components/BarriereErreur'
import { Confirmation } from '@renderer/components/Confirmation'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { signalDuFil, signalDuProjet, useFilsLus, type SignalFil } from '@renderer/moteur/fils-lus'
import { LigneFil } from './LigneFil'
import { useFilDuChef } from './useFilDuChef'
import { useModales } from './useModales'

const SIGNAUX: Record<SignalFil, { libelle: string; point: string }> = {
  attend_accord: { libelle: 'Un agent attend votre accord', point: 'bg-attention-point' },
  non_lu: { libelle: 'Réponse non lue', point: 'bg-information-point' }
}

interface ProprietesProjetDansMenu {
  projet: Projet
  /** Les fils du projet à lister (ceux du chef d'équipe), déjà triés. */
  fils: Fil[]
  maintenant: number
}

export function ProjetDansMenu({
  projet,
  fils,
  maintenant
}: ProprietesProjetDansMenu): React.JSX.Element {
  const { actions, etats, fils: tousLesFils } = useMoteur()
  const lus = useFilsLus()
  const modales = useModales()
  const ouvrirFilDuChef = useFilDuChef()
  const navigate = useNavigate()
  const filOuvert = useMatch('/fil/:filId')?.params.filId
  const [deplie, setDeplie] = useState(true)
  const [confirmation, setConfirmation] = useState(false)
  const idListe = `fils-${projet.id}`
  // Déplié, chaque fil porte sa propre pastille.
  const signal = deplie
    ? null
    : signalDuProjet(fils.map((fil) => signalDuFil(fil, etats, lus, filOuvert)))

  async function retirer(): Promise<void> {
    // Le fil ouvert peut être un fil de mission, que la liste ne montre pas.
    const ouvertIci = tousLesFils.some((fil) => fil.projetId === projet.id && fil.id === filOuvert)
    await actions.retirerProjet(projet.id)
    if (ouvertIci) navigate('/')
  }

  return (
    <li className="mt-0.5">
      <div className="group/projet flex h-8 items-center rounded-md transition-colors duration-(--duree-etat) hover:bg-fond-survol-page">
        <button
          type="button"
          aria-expanded={deplie}
          aria-controls={idListe}
          onClick={() => setDeplie(!deplie)}
          title={projet.chemin}
          className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md pl-1.5 text-left text-libelle font-medium text-texte focus-visible:outline-2 focus-visible:outline-vert"
        >
          <ChevronRight
            aria-hidden="true"
            className={cn(
              'size-3.5 shrink-0 text-texte-doux transition-transform duration-(--duree-etat) ease-out',
              deplie && 'rotate-90'
            )}
            strokeWidth={2}
          />
          <span className="truncate">{projet.nom}</span>
          {signal && (
            <span
              title={SIGNAUX[signal].libelle}
              className={cn(
                'fondu mr-1 ml-auto size-2 shrink-0 rounded-full',
                SIGNAUX[signal].point
              )}
            >
              <span className="sr-only">, {SIGNAUX[signal].libelle}</span>
            </span>
          )}
        </button>
        <div className="flex items-center gap-0.5 pr-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                className="size-7 text-texte-pale hover:bg-surface hover:text-texte"
                aria-label={`Nouveau fil avec le chef d'équipe dans ${projet.nom}`}
                onClick={() => ouvrirFilDuChef(projet.id)}
              >
                <Plus strokeWidth={1.75} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Nouveau fil avec le chef d&apos;équipe</TooltipContent>
          </Tooltip>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                className="size-7 opacity-0 transition-opacity duration-(--duree-etat) group-focus-within/projet:opacity-100 group-hover/projet:opacity-100 hover:bg-surface data-[state=open]:bg-surface data-[state=open]:opacity-100"
                aria-label={`Actions du projet ${projet.nom}`}
              >
                <Ellipsis strokeWidth={1.75} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onSelect={() => ouvrirFilDuChef(projet.id)}>
                <MessageSquarePlus strokeWidth={1.75} />
                Nouveau fil avec le chef d&apos;équipe
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => modales.ouvrirNouveauFil(projet.id)}>
                <Users strokeWidth={1.75} />
                Parler à un autre agent…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setConfirmation(true)}>
                <FolderMinus strokeWidth={1.75} />
                Retirer le projet
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {deplie && (
        <div id={idListe} className="fondu">
          {fils.length > 0 ? (
            <ul className="mt-px space-y-px">
              {fils.map((fil) => (
                <BarriereErreur key={fil.id} zone="Ce fil" compacte element="li">
                  <LigneFil
                    fil={fil}
                    maintenant={maintenant}
                    ouvert={fil.id === filOuvert}
                    filOuvert={filOuvert}
                  />
                </BarriereErreur>
              ))}
            </ul>
          ) : (
            <button
              type="button"
              onClick={() => ouvrirFilDuChef(projet.id)}
              className="mt-px flex h-8 w-full items-center gap-2 rounded-md pl-6 text-left text-petite text-texte-doux transition-colors duration-(--duree-etat) hover:bg-fond-survol-page hover:text-texte focus-visible:outline-2 focus-visible:outline-vert"
            >
              <Plus aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
              Ouvrir un premier fil
            </button>
          )}
        </div>
      )}

      <Confirmation
        ouverte={confirmation}
        onOuvertureChange={setConfirmation}
        titre={`Retirer le projet « ${projet.nom} » ?`}
        description="Le projet et ses fils disparaissent de l'application. Le dossier et ses fichiers restent sur le disque, sans changement."
        libelleAction="Retirer le projet"
        onConfirmer={retirer}
      />
    </li>
  )
}
