import { useCallback, useEffect, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, CircleX, LoaderCircle, Send } from 'lucide-react'
import type { AgentDeDepart, VerificationPoste } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { CLASSES_TON } from '@renderer/components/statuts'
import { Button } from '@renderer/components/ui/button'
import { Checkbox, Label, Textarea } from '@renderer/components/ui/champs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import { messageErreur } from '@renderer/lib/erreurs'
import { cn } from '@renderer/lib/utils'
import { basculer, identifiantsChoisis, selectionInitiale, selectionProposee } from './selection'
import { useDiscussionChef } from './useDiscussionChef'

interface ProprietesDialogue {
  ouvert: boolean
  /** « Plus tard » : fermer sans choisir. */
  onReporter: () => void
  /** L'équipe est enregistrée. */
  onTermine: () => void
}

/** L'écran du premier lancement : vérification du poste, puis deux voies pour choisir l'équipe
 *  (la liste, ou une petite discussion avec le chef qui coche la liste). Fermer sans choisir
 *  laisse le chef seul ; l'écran revient au prochain démarrage. */
export function DialoguePremierLancement({
  ouvert,
  onReporter,
  onTermine
}: ProprietesDialogue): React.JSX.Element {
  return (
    <Dialog open={ouvert} onOpenChange={(ouverte) => !ouverte && onReporter()}>
      {/* Seul « Plus tard » ferme l'écran : un clic à côté ou Échap pendant l'enregistrement le
          refermerait comme un report, alors que l'équipe s'enregistre quand même. */}
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(evenement) => evenement.preventDefault()}
        onInteractOutside={(evenement) => evenement.preventDefault()}
        className="h-[calc(100vh-4rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-4 overflow-hidden sm:max-w-3xl"
      >
        <Contenu onReporter={onReporter} onTermine={onTermine} />
      </DialogContent>
    </Dialog>
  )
}

type Chargement<T> =
  { etat: 'en_cours' } | { etat: 'erreur'; message: string } | { etat: 'pret'; valeur: T }

/** Le contenu vit sous la modale : fermée, tout est oublié (état, discussion, réponses en vol). */
function Contenu({ onReporter, onTermine }: Omit<ProprietesDialogue, 'ouvert'>): React.JSX.Element {
  const [departs, setDeparts] = useState<Chargement<AgentDeDepart[]>>({ etat: 'en_cours' })
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set())
  const [propose, setPropose] = useState(false)
  const [enregistrement, setEnregistrement] = useState<'repos' | 'en_cours'>('repos')
  const [erreurEnregistrement, setErreurEnregistrement] = useState<string | null>(null)
  const [tentativeDeparts, setTentativeDeparts] = useState(0)

  useEffect(() => {
    let actif = true
    window.bureau.equipe.depart().then(
      (liste) => {
        if (!actif) return
        setDeparts({ etat: 'pret', valeur: liste })
        setSelection(selectionInitiale(liste))
      },
      (echec: unknown) => {
        if (actif) setDeparts({ etat: 'erreur', message: messageErreur(echec) })
      }
    )
    return () => {
      actif = false
    }
  }, [tentativeDeparts])

  // Écrire dans le moteur : la réponse d'une fenêtre fermée entre-temps n'écrit plus rien.
  const vivant = useRef(true)
  useEffect(() => {
    vivant.current = true
    return () => {
      vivant.current = false
    }
  }, [])

  const liste = departs.etat === 'pret' ? departs.valeur : []
  const chef = liste.find((agent) => agent.estChef)

  const discussion = useDiscussionChef((agentIds) => {
    setSelection(selectionProposee(liste, agentIds))
    setPropose(true)
  })
  const poste = useVerificationPoste()
  const discussionPossible = poste.verification?.pret !== false

  function valider(): void {
    setEnregistrement('en_cours')
    setErreurEnregistrement(null)
    window.bureau.equipe.composer(identifiantsChoisis(liste, selection)).then(
      () => {
        if (vivant.current) onTermine()
      },
      (echec: unknown) => {
        if (!vivant.current) return
        setErreurEnregistrement(messageErreur(echec))
        setEnregistrement('repos')
      }
    )
  }

  const enCours = enregistrement === 'en_cours'

  return (
    <>
      <DialogHeader>
        <DialogTitle>Bienvenue : composons votre équipe</DialogTitle>
        <DialogDescription>
          Le chef d&apos;équipe est déjà là. Choisissez les agents qui l&apos;accompagneront, ou
          décrivez votre métier et il vous les propose. « Plus tard » : le chef travaille seul, et
          cet écran revient au prochain démarrage.
        </DialogDescription>
      </DialogHeader>

      <div className="-mx-1 flex min-h-0 flex-col gap-5 overflow-y-auto px-1 pb-1">
        <BandeauPoste poste={poste} />

        {departs.etat === 'en_cours' && (
          <p role="status" className="text-texte-doux">
            Chargement de la liste des agents…
          </p>
        )}
        {departs.etat === 'erreur' && (
          <MessageErreur onReessayer={() => setTentativeDeparts((n) => n + 1)}>
            {`La liste des agents n'a pas pu être lue. ${departs.message}`}
          </MessageErreur>
        )}
        {departs.etat === 'pret' && (
          <>
            <SectionDiscussion
              chef={chef}
              discussion={discussion}
              possible={discussionPossible}
              propose={propose}
            />
            <SectionListe
              departs={liste}
              selection={selection}
              desactive={enCours}
              onBasculer={(id) => setSelection((courante) => basculer(liste, courante, id))}
            />
          </>
        )}
      </div>

      <div className="flex flex-col gap-3">
        {erreurEnregistrement && (
          <MessageErreur>{`L'équipe n'a pas pu être enregistrée. ${erreurEnregistrement}`}</MessageErreur>
        )}
        <DialogFooter>
          <Button variant="ghost" disabled={enCours} onClick={onReporter}>
            Plus tard
          </Button>
          <Button
            disabled={departs.etat !== 'pret' || enCours || discussion.enAttente}
            onClick={valider}
          >
            {enCours ? 'Enregistrement…' : 'Commencer avec cette équipe'}
          </Button>
        </DialogFooter>
      </div>
    </>
  )
}

// ---------- Vérification du poste ----------

interface EtatPoste {
  verification: VerificationPoste | null
  erreur: string | null
  enCours: boolean
  relancer: () => void
}

/** Relit le poste (Claude Code installé et connecté) à l'ouverture et à la demande : lecture
 *  seule, rien n'est consommé. Seule la dernière demande compte. */
function useVerificationPoste(): EtatPoste {
  const [verification, setVerification] = useState<VerificationPoste | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(true)
  const derniere = useRef(0)

  const lancer = useCallback((): void => {
    const numero = ++derniere.current
    window.bureau.poste.verifier().then(
      (resultat) => {
        if (numero !== derniere.current) return
        setVerification(resultat)
        setErreur(null)
        setEnCours(false)
      },
      (echec: unknown) => {
        if (numero !== derniere.current) return
        setErreur(messageErreur(echec))
        setEnCours(false)
      }
    )
  }, [])

  useEffect(() => {
    lancer()
    const compteur = derniere
    return () => {
      compteur.current++
    }
  }, [lancer])

  return {
    verification,
    erreur,
    enCours,
    relancer: () => {
      setEnCours(true)
      setErreur(null)
      lancer()
    }
  }
}

function BandeauPoste({ poste }: { poste: EtatPoste }): React.JSX.Element {
  const { verification, erreur, enCours, relancer } = poste

  if (erreur) {
    return (
      <MessageErreur
        onReessayer={relancer}
      >{`Le poste n'a pas pu être vérifié. ${erreur}`}</MessageErreur>
    )
  }
  if (!verification) {
    return (
      <p role="status" className="flex items-center gap-2 text-texte-doux">
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" strokeWidth={1.75} />
        Vérification de Claude Code sur cet ordinateur…
      </p>
    )
  }
  if (verification.pret) {
    return (
      <p
        className={cn(
          'flex items-center gap-2 rounded-lg px-4 py-2.5 text-libelle font-medium',
          CLASSES_TON.succes.pastille
        )}
      >
        <CircleCheck aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
        Claude Code est prêt sur cet ordinateur.
      </p>
    )
  }
  const bloquants = verification.points.filter((point) => point.niveau === 'bloquant')
  return (
    <div
      role="alert"
      className={cn('flex flex-col gap-2 rounded-lg px-4 py-3', CLASSES_TON.danger.pastille)}
    >
      <p className="flex items-start gap-2 font-semibold">
        <CircleX aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
        Claude Code n&apos;est pas prêt : la discussion avec le chef ne marchera pas.
      </p>
      <ul className="flex flex-col gap-1 pl-6 text-libelle">
        {bloquants.map((point) => (
          <li key={point.sujet}>
            <span className="font-medium">{point.titre}.</span> {point.message}
          </li>
        ))}
      </ul>
      <p className="pl-6 text-libelle">Vous pouvez quand même choisir vos agents dans la liste.</p>
      <div className="pl-6">
        <Button size="sm" variant="outline" disabled={enCours} onClick={relancer}>
          {enCours ? 'Vérification…' : 'Vérifier à nouveau'}
        </Button>
      </div>
    </div>
  )
}

// ---------- Voie b : décrire mon métier ----------

function SectionDiscussion({
  chef,
  discussion,
  possible,
  propose
}: {
  chef: AgentDeDepart | undefined
  discussion: ReturnType<typeof useDiscussionChef>
  possible: boolean
  propose: boolean
}): React.JSX.Element {
  const [brouillon, setBrouillon] = useState('')
  const fin = useRef<HTMLDivElement>(null)
  const { enAttente, erreur, pleine } = discussion

  // La discussion défile vers le dernier message, sans animation qui fatigue.
  useEffect(() => {
    fin.current?.scrollIntoView({ block: 'end' })
  }, [discussion.discussion.length, enAttente, erreur])

  function envoyer(): void {
    if (discussion.envoyer(brouillon)) setBrouillon('')
  }

  const saisieBloquee = !possible || enAttente || pleine

  return (
    <section
      aria-labelledby="titre-decrire-metier"
      className="flex flex-col gap-3 rounded-lg border border-bordure bg-fond-page px-4 py-4"
    >
      <div>
        <h3 id="titre-decrire-metier" className="font-semibold text-texte">
          Décrire mon métier
        </h3>
        <p className="mt-0.5 text-libelle text-texte-doux">
          Dites en quelques phrases ce que vous faites : le chef peut poser une question, puis coche
          pour vous les agents utiles dans la liste ci-dessous.
        </p>
      </div>

      {(discussion.discussion.length > 0 || enAttente || erreur) && (
        <div
          role="log"
          aria-live="polite"
          aria-label="Discussion avec le chef d'équipe"
          className="flex max-h-72 flex-col gap-3 overflow-y-auto"
        >
          {discussion.discussion.map((echange, index) => (
            <Bulle key={index} deLUtilisateur={echange.auteur === 'utilisateur'} chef={chef}>
              {echange.texte}
            </Bulle>
          ))}
          {enAttente && (
            <p role="status" className="flex items-center gap-2 text-libelle text-texte-doux">
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" strokeWidth={1.75} />
              Le chef réfléchit…
            </p>
          )}
          <div ref={fin} />
        </div>
      )}

      {erreur && (
        <MessageErreur onReessayer={discussion.pleine ? undefined : discussion.reessayer}>
          {erreur}
        </MessageErreur>
      )}

      {propose && (
        <p
          className={cn(
            'flex items-center gap-2 rounded-md px-3 py-2 text-libelle',
            CLASSES_TON.information.pastille
          )}
        >
          <CircleCheck aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
          La liste ci-dessous est cochée d&apos;après la proposition du chef : ajustez-la avant de
          valider.
        </p>
      )}

      {!possible ? (
        <p className="flex items-start gap-2 text-libelle text-texte-doux">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          La discussion reprendra quand Claude Code sera prêt.
        </p>
      ) : pleine ? (
        <p className="text-libelle text-texte-doux">
          La discussion est assez longue : terminez dans la liste ci-dessous.
        </p>
      ) : (
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Label htmlFor="message-chef" className="sr-only">
              Votre message au chef d&apos;équipe
            </Label>
            <Textarea
              id="message-chef"
              value={brouillon}
              rows={2}
              disabled={saisieBloquee}
              placeholder="Par exemple : je gère des dossiers clients et je rédige un compte rendu chaque semaine."
              onChange={(evenement) => setBrouillon(evenement.target.value)}
              onKeyDown={(evenement) => {
                // Entrée envoie, Maj+Entrée va à la ligne ; pas pendant une saisie assistée.
                if (
                  evenement.key === 'Enter' &&
                  !evenement.shiftKey &&
                  !evenement.nativeEvent.isComposing
                ) {
                  evenement.preventDefault()
                  envoyer()
                }
              }}
              className="min-h-0 resize-none"
            />
          </div>
          <Button disabled={saisieBloquee || brouillon.trim() === ''} onClick={envoyer}>
            <Send aria-hidden="true" strokeWidth={1.75} />
            Envoyer
          </Button>
        </div>
      )}
    </section>
  )
}

function Bulle({
  deLUtilisateur,
  chef,
  children
}: {
  deLUtilisateur: boolean
  chef: AgentDeDepart | undefined
  children: string
}): React.JSX.Element {
  return (
    <div className={cn('flex items-start gap-2', deLUtilisateur && 'justify-end')}>
      {!deLUtilisateur && chef && <AvatarAgent agent={chef} taille={28} />}
      <p
        className={cn(
          'max-w-[85%] rounded-lg px-3 py-2 whitespace-pre-wrap',
          deLUtilisateur
            ? 'bg-vert-voile text-texte'
            : 'border border-bordure bg-surface text-texte'
        )}
      >
        {children}
      </p>
    </div>
  )
}

// ---------- Voie a : la liste ----------

function SectionListe({
  departs,
  selection,
  desactive,
  onBasculer
}: {
  departs: AgentDeDepart[]
  selection: ReadonlySet<string>
  desactive: boolean
  onBasculer: (id: string) => void
}): React.JSX.Element {
  return (
    <section aria-labelledby="titre-liste-agents" className="flex flex-col gap-2">
      <h3 id="titre-liste-agents" className="font-semibold text-texte">
        Choisir dans la liste
      </h3>
      {departs.length === 0 ? (
        <p className="text-texte-doux">
          Aucun autre agent n&apos;est proposé : le chef d&apos;équipe travaillera seul.
        </p>
      ) : (
        <ul className="flex flex-col rounded-lg border border-bordure">
          {departs.map((agent) => (
            <li key={agent.id} className="border-t border-bordure-ligne first:border-t-0">
              <Label
                htmlFor={`agent-${agent.id}`}
                className={cn(
                  'flex items-start gap-3 px-4 py-3',
                  agent.estChef || desactive
                    ? 'cursor-default'
                    : 'cursor-pointer hover:bg-fond-survol'
                )}
              >
                <Checkbox
                  id={`agent-${agent.id}`}
                  className="mt-1"
                  checked={agent.estChef || selection.has(agent.id)}
                  disabled={agent.estChef || desactive}
                  onCheckedChange={() => onBasculer(agent.id)}
                />
                <AvatarAgent agent={agent} taille={32} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold">{agent.nom}</span>
                    <span className="text-libelle font-normal text-texte-doux">{agent.role}</span>
                    {agent.estChef && (
                      <span className="text-petite font-normal text-texte-pale">
                        Toujours présent
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-libelle font-normal text-texte-doux">
                    {agent.description}
                  </span>
                </span>
              </Label>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
