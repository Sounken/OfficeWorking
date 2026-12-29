import { useState } from 'react'
import { useMatch } from 'react-router'
import { Ellipsis, FolderMinus, Pencil, Plus } from 'lucide-react'
import type { Espace, Fil } from '@shared/contrat'
import { COULEURS_TEINTE } from '@shared/teintes'
import { Confirmation } from '@renderer/components/Confirmation'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { useMoteur } from '@renderer/moteur/contexte'
import { signalDuFil, signalDuGroupe, useFilsLus } from '@renderer/moteur/fils-lus'
import { EnTeteRepliable } from './EnTeteRepliable'
import { ListeFils } from './ListeFils'
import { ModaleEspace } from './ModaleEspace'
import { useFilDuChef } from './useFilDuChef'

/** Un espace d'un projet : ses fils, le long d'une barre à sa couleur. */
export function EspaceDansMenu({
  espace,
  fils,
  maintenant
}: {
  espace: Espace
  fils: Fil[]
  maintenant: number
}): React.JSX.Element {
  const { etats, missions } = useMoteur()
  const lus = useFilsLus()
  const ouvrirFilDuChef = useFilDuChef()
  const filOuvert = useMatch('/fil/:filId')?.params.filId
  const [deplie, setDeplie] = useState(true)
  const [modification, setModification] = useState(false)
  const [confirmation, setConfirmation] = useState(false)
  const idListe = `fils-${espace.id}`
  const ouvrir = (): void => void ouvrirFilDuChef(espace.projetId, { espaceId: espace.id })

  return (
    <li className="relative mt-0.5 pl-4">
      <span
        aria-hidden="true"
        className="absolute inset-y-0.5 left-0.5 w-[3px] rounded-full"
        style={{ backgroundColor: COULEURS_TEINTE[espace.teinte].point }}
      />
      <EnTeteRepliable
        nom={espace.nom}
        infobulle={`Espace ${espace.nom}`}
        deplie={deplie}
        onBasculer={() => setDeplie(!deplie)}
        idListe={idListe}
        signal={
          deplie
            ? 'calme'
            : signalDuGroupe(fils.map((fil) => signalDuFil(fil, etats, missions, lus, filOuvert)))
        }
        discret
      >
        <Button
          variant="ghost"
          size="icon-xs"
          className="size-7 opacity-0 transition-opacity duration-(--duree-etat) group-focus-within/entete:opacity-100 group-hover/entete:opacity-100 hover:bg-surface"
          aria-label={`Nouveau fil dans l'espace ${espace.nom}`}
          title="Nouveau fil dans cet espace"
          onClick={ouvrir}
        >
          <Plus strokeWidth={1.75} />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              className="size-7 opacity-0 transition-opacity duration-(--duree-etat) group-focus-within/entete:opacity-100 group-hover/entete:opacity-100 hover:bg-surface data-[state=open]:bg-surface data-[state=open]:opacity-100"
              aria-label={`Actions de l'espace ${espace.nom}`}
            >
              <Ellipsis strokeWidth={1.75} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={() => setModification(true)}>
              <Pencil strokeWidth={1.75} />
              Modifier l&apos;espace…
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirmation(true)}>
              <FolderMinus strokeWidth={1.75} />
              Supprimer l&apos;espace
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </EnTeteRepliable>

      {deplie && <ListeFils id={idListe} fils={fils} maintenant={maintenant} onPremier={ouvrir} />}

      {modification && (
        <ModaleEspace
          projetId={espace.projetId}
          espace={espace}
          onFermer={() => setModification(false)}
        />
      )}
      <Confirmation
        ouverte={confirmation}
        onOuvertureChange={setConfirmation}
        titre={`Supprimer l'espace « ${espace.nom} » ?`}
        description="Ses fils restent dans le projet, avec leurs conversations."
        libelleAction="Supprimer l'espace"
        onConfirmer={() => window.bureau.espaces.supprimer(espace.id)}
      />
    </li>
  )
}
