import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, CircleAlert } from 'lucide-react'
import type { Agent, EtatAgent, Message } from '@shared/contrat'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { EtatVide } from '@renderer/components/EtatVide'
import { useMaintenant } from '@renderer/lib/dates'
import { separerFichiersTouches } from '@renderer/lib/fichiers-touches'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'
import { equipeDuTour, ligneDeDuree } from './duree-du-tour'
import { LigneTravail } from './LigneTravail'
import { MessageAgent, MessageApplication, MessageUtilisateur } from './Messages'

/** En deçà de cette distance du bas, on considère que l'utilisateur y est. */
const SEUIL_BAS = 48

interface ProprietesFilMessages {
  /** `undefined` tant que les messages ne sont pas chargés. */
  messages: Message[] | undefined
  erreur: string | undefined
  agent: Agent | undefined
  /** État de l'agent du fil quand il y est occupé, sinon `null`. */
  etatDansLeFil: EtatAgent | null
}

/** La conversation, qui défile seule. Elle suit le bas tant que l'utilisateur y est, ne
 *  bouge plus s'il remonte, et propose alors d'y revenir. À remonter pour chaque fil. */
export function FilMessages({
  messages,
  erreur,
  agent,
  etatDansLeFil
}: ProprietesFilMessages): React.JSX.Element {
  const { equipe, missions } = useMoteur()
  const maintenant = useMaintenant()
  const zone = useRef<HTMLDivElement>(null)
  const contenu = useRef<HTMLDivElement>(null)
  const colle = useRef(true)
  const [auBas, setAuBas] = useState(true)

  function allerEnBas(comportement: ScrollBehavior): void {
    const element = zone.current
    if (!element) return
    colle.current = true
    element.scrollTo({ top: element.scrollHeight, behavior: comportement })
  }

  // Le contenu grandit (message qui arrive, texte qui s'écrit, journal qui se déplie) :
  // on le suit si l'utilisateur était en bas.
  useEffect(() => {
    const element = zone.current
    const bloc = contenu.current
    if (!element || !bloc) return
    const observateur = new ResizeObserver(() => {
      if (colle.current) element.scrollTop = element.scrollHeight
    })
    observateur.observe(bloc)
    return () => observateur.disconnect()
  }, [])

  // Un message de l'utilisateur ramène toujours en bas, même s'il était remonté.
  const dernierDeLUtilisateur = messages?.findLast((m) => m.auteur.type === 'utilisateur')?.id
  useLayoutEffect(() => {
    if (dernierDeLUtilisateur) allerEnBas('instant')
  }, [dernierDeLUtilisateur])

  function surDefilement(): void {
    const element = zone.current
    if (!element) return
    const enBas = element.scrollHeight - element.scrollTop - element.clientHeight < SEUIL_BAS
    colle.current = enBas
    setAuBas(enBas)
  }

  // Calculé au rendu : un questionnaire est répondu dès qu'un message du fil porte ses réponses.
  const reponsesParQuestionnaire = new Map(
    (messages ?? []).flatMap((m) =>
      m.reponsesQuestionnaire
        ? [[m.reponsesQuestionnaire.questionnaireId, m.reponsesQuestionnaire] as const]
        : []
    )
  )
  const reponseEnCours = messages?.some((m) => m.etat === 'en_cours') ?? false
  const dernier = messages?.at(-1)

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={zone}
        onScroll={surDefilement}
        className="barre-fine h-full overflow-y-auto [scrollbar-gutter:stable]"
      >
        <div
          ref={contenu}
          className="mx-auto flex min-h-full max-w-[800px] flex-col gap-7 px-10 pt-8 pb-6"
        >
          {messages === undefined && erreur && (
            <p role="alert" className="m-auto flex items-center gap-2 text-danger-texte">
              <CircleAlert aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {erreur}
            </p>
          )}
          {messages?.length === 0 && !etatDansLeFil && agent && (
            <EtatVide
              className="my-auto"
              visuel={<AvatarAgent agent={agent} taille={44} className="mb-4" />}
              titre={`Début du fil avec ${agent.nom}`}
              description={`${agent.role}. ${agent.description} Écrivez votre demande ci-dessous.`}
            />
          )}
          {messages?.map((message) => {
            switch (message.auteur.type) {
              case 'utilisateur':
                return (
                  <MessageUtilisateur key={message.id} message={message} maintenant={maintenant} />
                )
              case 'application':
                return (
                  <MessageApplication
                    key={message.id}
                    message={message}
                    maintenant={maintenant}
                    fichiersTouches={separerFichiersTouches(message, missions)}
                  />
                )
              case 'agent': {
                const auteur = agentParId(equipe, message.auteur.agentId)
                return (
                  <MessageAgent
                    key={message.id}
                    message={message}
                    agent={auteur}
                    etatDansLeFil={etatDansLeFil}
                    maintenant={maintenant}
                    reponses={reponsesParQuestionnaire.get(message.id)}
                    ligneDuree={
                      auteur?.estChef
                        ? ligneDeDuree(
                            message,
                            equipeDuTour(message, messages, missions),
                            (id) => agentParId(equipe, id)?.nom ?? 'Agent retiré'
                          )
                        : null
                    }
                  />
                )
              }
            }
          })}
          {/* L'agent est au travail mais sa réponse n'a pas encore commencé. */}
          {messages && etatDansLeFil && !reponseEnCours && agent && (
            <div className="flex items-center gap-3">
              <AvatarAgent agent={agent} taille={28} />
              <LigneTravail nom={agent.nom} etat={etatDansLeFil} />
            </div>
          )}
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {agent && dernier?.auteur.type === 'agent' && dernier.etat === 'termine'
          ? `${agent.nom} a répondu.`
          : ''}
      </p>

      {!auBas && (
        <button
          type="button"
          onClick={() =>
            allerEnBas(
              window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
            )
          }
          className="fondu absolute bottom-3 left-1/2 inline-flex h-8 -translate-x-1/2 items-center gap-1.5 rounded-full border border-bordure bg-surface pr-3.5 pl-3 text-libelle text-texte shadow-calque transition-colors duration-(--duree-etat) hover:bg-fond-survol focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vert"
        >
          <ArrowDown aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
          Dernier message
        </button>
      )}
    </div>
  )
}
