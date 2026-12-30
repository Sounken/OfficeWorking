import { useState } from 'react'
import { useMatch, useNavigate } from 'react-router'
import {
  Ellipsis,
  FolderMinus,
  LayersPlus,
  MessageSquarePlus,
  NotebookText,
  Plus,
  Users
} from 'lucide-react'
import type { Fil, Projet } from '@shared/contrat'
import { Confirmation } from '@renderer/components/Confirmation'
import { Button } from '@renderer/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@renderer/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { useMoteur } from '@renderer/moteur/contexte'
import { signalDuFil, signalDuGroupe, useFilsLus } from '@renderer/moteur/fils-lus'
import { FicheDuProjet } from '@renderer/obsidian/FicheDuProjet'
import { useFichiersModifies } from '@renderer/panneau/brouillons'
import { compter } from '@renderer/lib/format'
import { EnTeteRepliable } from './EnTeteRepliable'
import { EspaceDansMenu } from './EspaceDansMenu'
import { ListeFils } from './ListeFils'
import { ModaleEspace } from './ModaleEspace'
import { useFilDuChef } from './useFilDuChef'
import { useModales } from './useModales'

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
  const { actions, espaces, etats, missions, fils: tousLesFils } = useMoteur()
  const lus = useFilsLus()
  const modales = useModales()
  const ouvrirFilDuChef = useFilDuChef()
  const navigate = useNavigate()
  const filOuvert = useMatch('/fil/:filId')?.params.filId
  const [deplie, setDeplie] = useState(true)
  const [confirmation, setConfirmation] = useState(false)
  const [nouvelEspace, setNouvelEspace] = useState(false)
  const [fiche, setFiche] = useState(false)
  const nonEnregistres = useFichiersModifies(projet.id).size
  const siens = espaces.filter((espace) => espace.projetId === projet.id)
  const horsEspace = fils.filter((fil) => !siens.some((espace) => espace.id === fil.espaceId))
  const idListe = `fils-${projet.id}`
  // Déplié, chaque fil porte son propre signe.
  const signal = deplie
    ? 'calme'
    : signalDuGroupe(fils.map((fil) => signalDuFil(fil, etats, missions, lus, filOuvert)))

  async function retirer(): Promise<void> {
    // Le fil ouvert peut être un fil de mission, que la liste ne montre pas.
    const ouvertIci = tousLesFils.some((fil) => fil.projetId === projet.id && fil.id === filOuvert)
    await actions.retirerProjet(projet.id)
    if (ouvertIci) navigate('/')
  }

  return (
    <li className="mt-0.5">
      <EnTeteRepliable
        nom={projet.nom}
        infobulle={projet.chemin}
        deplie={deplie}
        onBasculer={() => setDeplie(!deplie)}
        idListe={idListe}
        signal={signal}
      >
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
              className="size-7 opacity-0 transition-opacity duration-(--duree-etat) group-focus-within/entete:opacity-100 group-hover/entete:opacity-100 hover:bg-surface data-[state=open]:bg-surface data-[state=open]:opacity-100"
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
            <DropdownMenuItem onSelect={() => setNouvelEspace(true)}>
              <LayersPlus strokeWidth={1.75} />
              Nouvel espace…
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setFiche(true)}>
              <NotebookText strokeWidth={1.75} />
              Serveur et bases…
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirmation(true)}>
              <FolderMinus strokeWidth={1.75} />
              Retirer le projet
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </EnTeteRepliable>

      {deplie && (
        <div id={idListe}>
          {siens.length > 0 && (
            <ul>
              {siens.map((espace) => (
                <EspaceDansMenu
                  key={espace.id}
                  espace={espace}
                  fils={fils.filter((fil) => fil.espaceId === espace.id)}
                  maintenant={maintenant}
                />
              ))}
            </ul>
          )}
          {(horsEspace.length > 0 || siens.length === 0) && (
            <ListeFils
              id={`${idListe}-racine`}
              fils={horsEspace}
              maintenant={maintenant}
              onPremier={() => ouvrirFilDuChef(projet.id)}
            />
          )}
        </div>
      )}

      {nouvelEspace && (
        <ModaleEspace projetId={projet.id} espace={null} onFermer={() => setNouvelEspace(false)} />
      )}
      <Dialog open={fiche} onOpenChange={setFiche}>
        <DialogContent className="sm:max-w-[440px]" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{projet.nom}</DialogTitle>
          </DialogHeader>
          <FicheDuProjet projet={projet} onQuitter={() => setFiche(false)} />
        </DialogContent>
      </Dialog>
      <Confirmation
        ouverte={confirmation}
        onOuvertureChange={setConfirmation}
        titre={`Retirer le projet « ${projet.nom} » ?`}
        description={`Le projet et ses fils disparaissent de l'application. Le dossier et ses fichiers restent sur le disque, sans changement.${
          nonEnregistres > 0
            ? ` Vos modifications non enregistrées seront perdues (${compter(nonEnregistres, 'fichier', 'fichiers')}).`
            : ''
        }`}
        libelleAction="Retirer le projet"
        onConfirmer={retirer}
      />
    </li>
  )
}
