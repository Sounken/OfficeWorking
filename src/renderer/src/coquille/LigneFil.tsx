import { useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router'
import {
  CalendarClock,
  Ellipsis,
  FolderInput,
  FolderOutput,
  MessagesSquare,
  Pencil,
  Plus,
  RefreshCcw,
  SquareTerminal,
  Trash2,
  type LucideIcon
} from 'lucide-react'
import { PROJET_TRANSVERSE_ID, type Fil, type LancementEnCours } from '@shared/contrat'
import { COULEURS_TEINTE } from '@shared/teintes'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { ChampTitreFil } from '@renderer/components/ChampTitreFil'
import { Confirmation } from '@renderer/components/Confirmation'
import { SigneFil } from '@renderer/components/SigneFil'
import { SIGNAUX } from '@renderer/components/signaux-fil'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { signalDuFil, useFilsLus } from '@renderer/moteur/fils-lus'
import { dateRelative } from '@renderer/lib/dates'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentDuFil, agentParId, alerteDuFil, missionsAMontrer } from '@renderer/moteur/selecteurs'
import { ModaleEspace } from './ModaleEspace'
import { SousFils } from './SousFils'

/** Ce qu'est le fil, quand ce n'est pas une simple discussion : une icône à la place du point. */
function natureDuFil(
  fil: Fil,
  lances: readonly LancementEnCours[]
): { icone: LucideIcon; libelle: string } | null {
  if (lances.length > 0) {
    const noms = lances.map(({ nom }) => nom).join(', ')
    return { icone: SquareTerminal, libelle: `terminal en cours : ${noms}` }
  }
  if (fil.automatisationId) return { icone: CalendarClock, libelle: 'automatisation' }
  if (fil.projetId === PROJET_TRANSVERSE_ID) return { icone: MessagesSquare, libelle: 'session' }
  return null
}

interface ProprietesLigneFil {
  fil: Fil
  maintenant: number
  ouvert: boolean
  /** Le fil affiché : celui-ci, l'une de ses missions, ou un autre. */
  filOuvert: string | undefined
}

export function LigneFil({
  fil,
  maintenant,
  ouvert,
  filOuvert
}: ProprietesLigneFil): React.JSX.Element {
  const { equipe, etats, fils, espaces, alertesBoucle, lancements, missions, actions } = useMoteur()
  const lus = useFilsLus()
  const alerte = alerteDuFil(fil.id, alertesBoucle, missions)
  const navigate = useNavigate()
  const [confirmation, setConfirmation] = useState(false)
  const [renommage, setRenommage] = useState(false)
  const [nouvelEspace, setNouvelEspace] = useState(false)
  const renommageDemande = useRef(false)
  const agent = agentDuFil(equipe, fil)
  const signal = signalDuFil(fil, etats, missions, lus, filOuvert)
  const attend = signal === 'attend_accord' || signal === 'attend_reponse'
  const nature = natureDuFil(
    fil,
    (lancements[fil.projetId] ?? []).filter(({ filId }) => filId === fil.id)
  )

  async function supprimer(): Promise<void> {
    await actions.supprimerFil(fil.id)
    if (ouvert) navigate('/')
  }

  // Le fil rangé revient par l'événement `fil_modifie`.
  async function ranger(espaceId: string | null): Promise<void> {
    await window.bureau.fils.deplacer(fil.id, espaceId)
  }

  // L'état n'y est pas : `SigneFil` le dit déjà à un lecteur d'écran.
  const description = [
    agent?.nom ?? 'Agent retiré',
    dateRelative(fil.modifieLe, maintenant),
    nature?.libelle
  ]
    .filter(Boolean)
    .join(' · ')

  // Une ligne : le signe du fil, son titre, puis l'agent à droite quand ce n'est pas le chef, à qui
  // l'on parle par défaut. Ce qui attend l'utilisateur est aussi écrit en clair.
  const contenu = (
    <>
      <SigneFil signal={signal} icone={nature?.icone} />
      <span className="min-w-0 flex-1">
        {renommage ? (
          <ChampTitreFil
            filId={fil.id}
            titre={fil.titre}
            onFin={() => setRenommage(false)}
            className="-ml-2 text-libelle"
          />
        ) : (
          <span
            className={cn(
              'block truncate text-libelle',
              signal === 'calme' && !ouvert ? 'text-texte-doux' : 'text-texte',
              signal === 'non_lu' && 'font-medium'
            )}
          >
            {fil.titre}
          </span>
        )}
        {attend && (
          <span aria-hidden="true" className="block truncate text-petite text-danger-texte">
            {SIGNAUX[signal].libelle}
          </span>
        )}
        <span className="sr-only">, {description}</span>
      </span>
      {alerte && (
        <span
          title={`${agentParId(equipe, alerte.agentId)?.nom ?? "L'agent"} relance la même commande en échec (${alerte.echecs} fois)`}
          className="flex size-4 shrink-0 items-center justify-center rounded-xs bg-attention-fond text-attention-texte"
        >
          <RefreshCcw aria-hidden="true" className="size-2.5" strokeWidth={1.75} />
          <span className="sr-only">Commande relancée en échec</span>
        </span>
      )}
      {agent && !agent.estChef && (
        <span className="shrink-0 transition-opacity duration-(--duree-etat) group-hover/fil:opacity-0 group-focus-within/fil:opacity-0">
          <AvatarAgent agent={agent} taille={20} />
        </span>
      )}
    </>
  )
  const classesLigne = cn(
    'flex min-h-8 items-center gap-2 rounded-md py-1 pr-2 transition-colors duration-(--duree-etat) focus-visible:outline-2 focus-visible:outline-vert',
    // Au survol, le titre laisse la place au bouton du menu.
    'group-focus-within/fil:pr-9 group-hover/fil:pr-9',
    // Une session n'est rangée sous aucun projet : elle reste au premier niveau.
    fil.projetId === PROJET_TRANSVERSE_ID ? 'pl-2' : 'pl-6',
    ouvert || renommage ? 'bg-vert-voile' : 'hover:bg-fond-survol-page'
  )

  return (
    <li>
      <div className="group/fil relative">
        {/* Pendant la saisie, la ligne n'est plus un lien : un clic dans le champ n'ouvre rien. */}
        {renommage ? (
          <div className={classesLigne}>{contenu}</div>
        ) : (
          <NavLink
            to={`/fil/${fil.id}`}
            draggable={false}
            title={`${SIGNAUX[signal].libelle} · ${description}`}
            onDoubleClick={() => setRenommage(true)}
            className={classesLigne}
          >
            {contenu}
          </NavLink>
        )}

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
          <DropdownMenuContent
            align="start"
            // Après « Renommer », le focus va au champ, pas au bouton du menu.
            onCloseAutoFocus={(evenement) => {
              if (renommageDemande.current) evenement.preventDefault()
              renommageDemande.current = false
            }}
          >
            <DropdownMenuItem
              onSelect={() => {
                renommageDemande.current = true
                setRenommage(true)
              }}
            >
              <Pencil strokeWidth={1.75} />
              Renommer
            </DropdownMenuItem>
            {fil.projetId !== PROJET_TRANSVERSE_ID && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <FolderInput strokeWidth={1.75} />
                  Ranger dans
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {espaces
                    .filter(({ id, projetId }) => projetId === fil.projetId && id !== fil.espaceId)
                    .map((espace) => (
                      <DropdownMenuItem key={espace.id} onSelect={() => ranger(espace.id)}>
                        <span
                          aria-hidden="true"
                          className="mx-1 size-2 rounded-full"
                          style={{ backgroundColor: COULEURS_TEINTE[espace.teinte].point }}
                        />
                        {espace.nom}
                      </DropdownMenuItem>
                    ))}
                  {fil.espaceId && (
                    <DropdownMenuItem onSelect={() => ranger(null)}>
                      <FolderOutput strokeWidth={1.75} />
                      Hors de tout espace
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onSelect={() => setNouvelEspace(true)}>
                    <Plus strokeWidth={1.75} />
                    Nouvel espace…
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirmation(true)}>
              <Trash2 strokeWidth={1.75} />
              Supprimer le fil
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <SousFils
        missions={missionsAMontrer(missions, fils, fil.id, filOuvert)}
        filOuvert={filOuvert}
      />

      {nouvelEspace && (
        <ModaleEspace
          projetId={fil.projetId}
          espace={null}
          onEnregistre={(espace) => ranger(espace.id)}
          onFermer={() => setNouvelEspace(false)}
        />
      )}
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
