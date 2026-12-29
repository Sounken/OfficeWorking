import { useEffect, useState, type FormEvent } from 'react'
import { useMatch, useNavigate } from 'react-router'
import { Check, ChevronRight, CircleAlert, FolderPlus } from 'lucide-react'
import { AGENT_TRANSVERSE_ID, type SessionClaude } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { EtatVide } from '@renderer/components/EtatVide'
import { Button } from '@renderer/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { dateRelative, useMaintenant } from '@renderer/lib/dates'
import { messageErreur } from '@renderer/lib/erreurs'
import { presentationAgent } from '@renderer/lib/presentation-agent'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { etatDe, projetParDefaut } from '@renderer/moteur/selecteurs'
import { useModales } from './useModales'

interface ProprietesModaleNouveauFil {
  ouverte: boolean
  /** Projet choisi d'avance (« Parler à un autre agent… » d'un projet) ; sinon, la modale le
   *  demande. */
  projetImpose: string | null
  /** Agent coché d'avance ; sinon, aucun. */
  agentInitial: string | null
  /** Échec de l'ouverture directe du fil du chef, à montrer dès l'ouverture. */
  erreurInitiale: string | null
  onFermer(): void
}

/** Le second choix : on parle d'habitude au chef d'équipe (voir `useFilDuChef`) ; cette
 *  modale choisit un autre agent, ou reprend une conversation Claude Code. */
export function ModaleNouveauFil({
  ouverte,
  projetImpose,
  agentInitial,
  erreurInitiale,
  onFermer
}: ProprietesModaleNouveauFil): React.JSX.Element {
  return (
    <Dialog open={ouverte} onOpenChange={(valeur) => !valeur && onFermer()}>
      <DialogContent
        className="flex flex-col sm:max-w-[720px]"
        onOpenAutoFocus={focaliserOptionCochee}
      >
        <ContenuNouveauFil
          key={`${projetImpose}/${agentInitial}`}
          projetImpose={projetImpose}
          agentInitial={agentInitial}
          erreurInitiale={erreurInitiale}
        />
      </DialogContent>
    </Dialog>
  )
}

// Choix d'une option dans une liste de cartes : le bouton radio natif, masqué, garde le
// clavier (flèches) et la lecture d'écran ; la carte montre l'état et le focus.
// Seul le choix porte le vert (bordure doublée vers l'intérieur, voile, coche) ; le focus est
// un anneau gris décalé, pour ne jamais se lire comme une sélection. Le voile ne peut pas
// foncer davantage sans faire tomber le texte doux des cartes sous 4,5:1 : la coche et la
// bordure font le gros du signal.
const CARTE_OPTION =
  'group flex cursor-pointer rounded-lg border border-bordure bg-surface transition-colors duration-(--duree-etat) hover:border-bordure-forte has-checked:border-vert has-checked:bg-vert-voile has-checked:shadow-[inset_0_0_0_1px_var(--vert)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-texte-doux'

/** Rond de bouton radio : vide, ou plein de vert avec sa coche quand la carte est choisie. */
function MarqueChoix({ className }: { className?: string }): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-4 shrink-0 items-center justify-center rounded-full border border-bordure-forte bg-surface transition-colors duration-(--duree-etat) group-has-checked:border-vert group-has-checked:bg-vert',
        className
      )}
    >
      <Check
        className="size-3 text-sur-vert opacity-0 transition-opacity duration-(--duree-etat) group-has-checked:opacity-100"
        strokeWidth={3}
      />
    </span>
  )
}

/** À l'ouverture, le focus va sur l'option cochée, comme dans un groupe radio, et non sur la
 *  première de la liste. */
function focaliserOptionCochee(evenement: Event): void {
  const cochee = (evenement.target as HTMLElement).querySelector<HTMLInputElement>(
    'input[type="radio"]:checked'
  )
  if (!cochee) return
  evenement.preventDefault()
  cochee.focus()
}

/** Monté à chaque ouverture : les choix repartent de zéro. */
function ContenuNouveauFil({
  projetImpose,
  agentInitial,
  erreurInitiale
}: {
  projetImpose: string | null
  agentInitial: string | null
  erreurInitiale: string | null
}): React.JSX.Element {
  const { projets, equipe, fils, missions, etats, actions } = useMoteur()
  const modales = useModales()
  const navigate = useNavigate()
  const filOuvert = useMatch('/fil/:filId')?.params.filId
  const [projetId, setProjetId] = useState(
    () =>
      projetImpose ??
      projetParDefaut({
        projets,
        fils,
        missions,
        filOuvert,
        agentId: agentInitial,
        etatAgent: agentInitial ? etatDe(etats, agentInitial) : undefined
      })
  )
  const [agentId, setAgentId] = useState(agentInitial)
  const [reprise, setReprise] = useState(false)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState(erreurInitiale)
  const projet = projets.find((candidat) => candidat.id === projetId)
  // L'agent de la vue d'ensemble a son fil à lui, hors de tout projet.
  const agentsDeProjet = equipe.filter((agent) => agent.id !== AGENT_TRANSVERSE_ID)

  if (!projet) {
    return (
      <>
        <DialogHeader className="sr-only">
          <DialogTitle>Nouveau fil</DialogTitle>
          <DialogDescription>Aucun projet importé.</DialogDescription>
        </DialogHeader>
        <EtatVide
          className="py-6"
          icone={FolderPlus}
          titre="Importez d'abord un projet."
          description="Un fil se rattache toujours à un projet : c'est dans son dossier que l'agent travaille."
          action={<Button onClick={modales.ouvrirImport}>Importer un projet</Button>}
        />
      </>
    )
  }

  function choisirProjet(id: string): void {
    setProjetId(id)
    setSessionId(null)
  }

  function basculerReprise(): void {
    setReprise(!reprise)
    setSessionId(null)
  }

  async function creer(evenement: FormEvent): Promise<void> {
    evenement.preventDefault()
    if (!agentId) return
    setEnCours(true)
    setErreur(null)
    try {
      const fil = await actions.creerFilDirect(projetId, agentId, {
        sessionClaudeId: sessionId ?? undefined
      })
      navigate(`/fil/${fil.id}`)
    } catch (e) {
      setErreur(messageErreur(e))
      setEnCours(false)
    }
  }

  return (
    <form onSubmit={creer} className="flex min-h-0 flex-col gap-5">
      <DialogHeader>
        <DialogTitle>{projetImpose ? 'Parler à un autre agent' : 'Nouveau fil'}</DialogTitle>
        <DialogDescription>
          {projetImpose ? (
            <>
              Dans <span className="font-medium text-texte">{projet.nom}</span>. D&apos;habitude,
              vous parlez au chef d&apos;équipe ; choisissez ici l&apos;agent à qui parler
              directement.
            </>
          ) : (
            "Choisissez le projet, puis l'agent avec qui travailler."
          )}
        </DialogDescription>
      </DialogHeader>

      <div className="cascade-champs -mx-1 flex min-h-0 flex-col gap-5 overflow-y-auto px-1 py-0.5">
        {!projetImpose && projets.length > 1 && (
          <fieldset>
            <legend className="mb-2 text-libelle font-medium text-texte">Projet</legend>
            <div className="flex flex-wrap gap-1.5">
              {projets.map((candidat) => (
                <label
                  key={candidat.id}
                  className={cn(
                    CARTE_OPTION,
                    'h-8 items-center gap-2 rounded-md pr-3 pl-2.5 text-libelle'
                  )}
                >
                  <input
                    type="radio"
                    name="projet"
                    className="sr-only"
                    checked={candidat.id === projetId}
                    onChange={() => choisirProjet(candidat.id)}
                  />
                  <MarqueChoix />
                  {candidat.nom}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend className="mb-2 text-libelle font-medium text-texte">Agent</legend>
          <div className="grid grid-cols-2 gap-2">
            {agentsDeProjet.map((agent) => (
              <label key={agent.id} className={cn(CARTE_OPTION, 'items-start gap-3 p-3')}>
                <input
                  type="radio"
                  name="agent"
                  className="sr-only"
                  checked={agent.id === agentId}
                  onChange={() => setAgentId(agent.id)}
                />
                <AvatarAgent agent={agent} taille={34} />
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="block font-medium text-texte">{agent.nom}</span>
                  <span className="mt-0.5 line-clamp-3 text-petite text-texte-doux">
                    {presentationAgent(agent)}
                  </span>
                </span>
                <MarqueChoix className="mt-0.5" />
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <button
            type="button"
            aria-expanded={reprise}
            aria-controls="sessions-claude"
            onClick={basculerReprise}
            className="flex items-center gap-1.5 rounded-md text-libelle text-texte-doux transition-colors duration-(--duree-etat) hover:text-texte focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
          >
            <ChevronRight
              aria-hidden="true"
              className={cn(
                'size-3.5 transition-transform duration-(--duree-etat) ease-out',
                reprise && 'rotate-90'
              )}
            />
            Reprendre une conversation Claude Code de ce projet
          </button>
          {reprise && (
            <ListeSessions
              key={projetId}
              projetId={projetId}
              sessionId={sessionId}
              onChoisir={setSessionId}
            />
          )}
        </div>

        {erreur && (
          <p role="alert" className="flex items-start gap-2 text-libelle text-danger-texte">
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            {erreur}
          </p>
        )}
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Annuler
          </Button>
        </DialogClose>
        <Button type="submit" disabled={!agentId || enCours}>
          {enCours ? 'Ouverture…' : 'Ouvrir le fil'}
        </Button>
      </DialogFooter>
    </form>
  )
}

type Sessions =
  | { etat: 'chargement' }
  | { etat: 'pret'; sessions: SessionClaude[] }
  | { etat: 'erreur'; message: string }

interface ProprietesListeSessions {
  projetId: string
  /** `null` : nouvelle conversation. */
  sessionId: string | null
  onChoisir(sessionId: string | null): void
}

/** Conversations Claude Code du projet. Remonté à chaque changement de projet. */
function ListeSessions({
  projetId,
  sessionId,
  onChoisir
}: ProprietesListeSessions): React.JSX.Element {
  const maintenant = useMaintenant()
  const [sessions, setSessions] = useState<Sessions>({ etat: 'chargement' })

  useEffect(() => {
    let actif = true
    window.bureau.projets.sessionsClaude(projetId).then(
      (liste) => actif && setSessions({ etat: 'pret', sessions: liste }),
      (e: unknown) => actif && setSessions({ etat: 'erreur', message: messageErreur(e) })
    )
    return () => {
      actif = false
    }
  }, [projetId])

  return (
    <div id="sessions-claude" className="fondu mt-2.5">
      {sessions.etat === 'chargement' && (
        <p className="text-libelle text-texte-pale">Recherche des conversations…</p>
      )}
      {sessions.etat === 'erreur' && (
        <p className="text-libelle text-danger-texte">{sessions.message}</p>
      )}
      {sessions.etat === 'pret' && sessions.sessions.length === 0 && (
        <p className="text-libelle text-texte-doux">
          Aucune conversation Claude Code dans ce projet.
        </p>
      )}
      {sessions.etat === 'pret' && sessions.sessions.length > 0 && (
        <fieldset>
          <legend className="sr-only">Conversation à reprendre</legend>
          {/* Six lignes visibles, les suivantes défilent dans le bloc. */}
          <div className="max-h-[264px] divide-y divide-bordure-ligne overflow-y-auto rounded-lg border border-bordure">
            {[null, ...sessions.sessions].map((session) => (
              <label
                key={session?.id ?? 'nouvelle'}
                className="flex h-11 cursor-pointer items-center gap-3 px-3.5 transition-colors duration-(--duree-etat) hover:bg-fond-survol has-checked:bg-vert-voile has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-vert"
              >
                <input
                  type="radio"
                  name="session"
                  className="size-3.5 shrink-0 accent-(--vert)"
                  checked={(session?.id ?? null) === sessionId}
                  onChange={() => onChoisir(session?.id ?? null)}
                />
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate text-libelle',
                    session ? 'text-texte' : 'text-texte-doux'
                  )}
                >
                  {session ? session.resume : 'Nouvelle conversation'}
                </span>
                {session && (
                  <span className="shrink-0 text-petite text-texte-doux">
                    {dateRelative(session.modifieeLe, maintenant)}
                  </span>
                )}
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  )
}
