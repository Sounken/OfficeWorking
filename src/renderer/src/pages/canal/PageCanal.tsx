import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowUp, FolderX, Hash, MessagesSquare, Reply, SmilePlus, X } from 'lucide-react'
import type { Agent, AuteurCanal, MessageCanal, TeinteAgent } from '@shared/contrat'
import { TEXTE_MAX, erreurTexte, memeAuteur } from '@shared/regles-canal'
import { COULEURS_TEINTE } from '@shared/teintes'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { BoutonRond } from '@renderer/components/BoutonRond'
import { EtatVide } from '@renderer/components/EtatVide'
import { MessageErreur } from '@renderer/components/MessageErreur'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { messageErreur } from '@renderer/lib/erreurs'
import { dateComplete, useMaintenant } from '@renderer/lib/dates'
import { useDefilementClavier } from '@renderer/lib/useDefilementClavier'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'
import { composerCanal, decouperMentions, libelleEcriture } from './regroupement'

interface Presentation {
  nom: string
  teinte: TeinteAgent
}

/** Les réactions proposées à l'utilisateur : peu, et courantes. */
const EMOJIS_COURANTS = ['👍', '👀', '🎉', '✅', '❓', '🙏']

const formatHeure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

/** Route `/canal/:projetId` : la discussion de l'équipe sur un projet, façon messagerie. */
export function PageCanal(): React.JSX.Element {
  const { projetId = '' } = useParams()
  const { projets, canaux, equipe, etats, fils, reglages, actions } = useMoteur()
  const maintenant = useMaintenant()
  const fin = useRef<HTMLDivElement>(null)
  const liste = useRef<HTMLDivElement>(null)
  useDefilementClavier(liste)
  const [texte, setTexte] = useState('')
  const [reponseA, setReponseA] = useState<MessageCanal | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [projetEnEchec, setProjetEnEchec] = useState<string | null>(null)
  const [tentative, setTentative] = useState(0)
  const projet = projets.find((candidat) => candidat.id === projetId)
  const messages = canaux[projetId]
  const lectureEnEchec = projetEnEchec === projetId

  useEffect(() => {
    let abandonne = false
    actions.chargerCanal(projetId).catch(() => {
      if (!abandonne) setProjetEnEchec(projetId)
    })
    return () => {
      abandonne = true
    }
  }, [projetId, actions, tentative])

  // Calculés pendant le rendu : ils ne dépendent que de l'état du moteur.
  const elements = useMemo(() => composerCanal(messages ?? [], maintenant), [messages, maintenant])
  const filsDuProjet = useMemo(
    () => new Set(fils.filter((fil) => fil.projetId === projetId).map((fil) => fil.id)),
    [fils, projetId]
  )
  const quiEcrit = equipe.filter((agent) => {
    const etat = etats[agent.id]
    return etat?.activite === 'travaille' && etat.filId !== null && filsDuProjet.has(etat.filId)
  })
  const libelleEcrit = libelleEcriture(quiEcrit.map((agent) => agent.nom))

  // Un nouveau message, ou quelqu'un qui se met à écrire, amène en bas : le canal se lit du
  // plus ancien au plus récent.
  useEffect(() => {
    fin.current?.scrollIntoView({ block: 'end' })
  }, [messages?.length, libelleEcrit])

  if (!projet) {
    return (
      <EtatVide
        className="flex-1"
        icone={FolderX}
        titre="Ce projet n'existe plus."
        description="Il a été retiré de l'application, avec son canal."
        action={
          <Button variant="outline" asChild>
            <Link to="/">Retour à l&apos;accueil</Link>
          </Button>
        }
      />
    )
  }

  const utilisateur: Presentation = { nom: reglages.nomUtilisateur || 'Vous', teinte: 'ardoise' }

  function qui(auteur: AuteurCanal): Presentation {
    if (auteur.type === 'utilisateur') return utilisateur
    const agent = agentParId(equipe, auteur.agentId)
    return agent ?? { nom: 'Agent retiré', teinte: 'ardoise' }
  }

  const refus = texte.trim() === '' ? null : erreurTexte(texte)

  async function envoyer(evenement: FormEvent): Promise<void> {
    evenement.preventDefault()
    if (texte.trim() === '' || refus) return
    setErreur(null)
    try {
      await actions.posterDansLeCanal(projetId, texte, reponseA?.id)
      setTexte('')
      setReponseA(null)
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }

  async function reagir(messageId: string, emoji: string): Promise<void> {
    setErreur(null)
    try {
      await actions.reagirDansLeCanal(projetId, messageId, emoji)
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }

  function allerAuMessage(messageId: string): void {
    document
      .getElementById(`canal-msg-${messageId}`)
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-bordure-ligne px-6">
        <Hash aria-hidden="true" className="size-5 text-texte-doux" strokeWidth={1.75} />
        <div className="min-w-0 leading-tight">
          <h1 className="text-[15px] font-semibold text-texte">Canal</h1>
          <p className="mt-0.5 truncate text-petite text-texte-doux" title={projet.nom}>
            {projet.nom}
          </p>
        </div>
      </header>

      <div ref={liste} className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
        {lectureEnEchec && (
          <MessageErreur
            className="mx-auto max-w-[800px] py-4"
            onReessayer={() => {
              setProjetEnEchec(null)
              setTentative((n) => n + 1)
            }}
          >
            Le canal de ce projet n&apos;a pas pu être lu.
          </MessageErreur>
        )}
        {!messages && !lectureEnEchec && (
          <p role="status" className="py-10 text-center text-texte-doux">
            Chargement du canal…
          </p>
        )}
        {messages && messages.length === 0 && (
          <EtatVide
            className="py-16"
            icone={MessagesSquare}
            titre="Le canal est calme."
            description="L'équipe discutera ici au fil des missions. Vous pouvez aussi lui écrire un mot."
          />
        )}
        <ul className="mx-auto max-w-[800px]">
          {elements.map((element) =>
            element.type === 'jour' ? (
              <li key={`jour-${element.cle}`} className="flex justify-center py-3">
                <span className="rounded-full bg-neutre-fond px-3 py-0.5 text-petite text-neutre-texte first-letter:uppercase">
                  {element.libelle}
                </span>
              </li>
            ) : (
              <LigneCanal
                key={element.message.id}
                message={element.message}
                debutDeGroupe={element.debutDeGroupe}
                messages={messages ?? []}
                equipe={equipe}
                qui={qui}
                onReagir={(emoji) => void reagir(element.message.id, emoji)}
                onRepondre={() => setReponseA(element.message)}
                onAllerA={allerAuMessage}
              />
            )
          )}
        </ul>
        {libelleEcrit && (
          <div
            role="status"
            className="mx-auto mt-3 flex max-w-[800px] items-center gap-2 text-petite text-texte-doux"
          >
            <span className="flex gap-1 rounded-full bg-neutre-fond px-2.5 py-2" aria-hidden="true">
              {[0, 1, 2].map((rang) => (
                <span
                  key={rang}
                  className="respiration size-1.5 rounded-full bg-texte-doux"
                  style={{ animationDelay: `${rang * 0.25}s` }}
                />
              ))}
            </span>
            {libelleEcrit}
          </div>
        )}
        <div ref={fin} />
      </div>

      <form
        onSubmit={(e) => void envoyer(e)}
        className="shrink-0 border-t border-bordure-ligne px-6 py-3"
      >
        <div className="mx-auto max-w-[800px]">
          {reponseA && (
            <div className="mb-2 flex items-center gap-2 rounded-md border border-bordure bg-surface py-1 pr-1 pl-3 text-petite">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-texte">Réponse à {qui(reponseA.auteur).nom}</p>
                <p className="truncate text-texte-doux" title={reponseA.texte}>
                  {reponseA.texte}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Annuler la réponse"
                onClick={() => setReponseA(null)}
              >
                <X strokeWidth={1.75} />
              </Button>
            </div>
          )}
          <div className="flex items-end gap-2 rounded-lg border border-bordure bg-surface pr-2 transition-[border-color,box-shadow] duration-(--duree-etat) focus-within:border-bordure-forte focus-within:shadow-[var(--anneau-saisie)]">
            <textarea
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  e.currentTarget.form?.requestSubmit()
                }
              }}
              rows={1}
              aria-label="Message au canal"
              placeholder="Un mot pour l'équipe…"
              className="block max-h-[calc(8lh+1.5rem)] min-h-[calc(1lh+1.5rem)] min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-3 pl-4 leading-normal text-texte outline-none field-sizing-content placeholder:text-texte-pale"
            />
            <div className="flex h-[calc(1lh+1.5rem)] shrink-0 items-center leading-normal">
              <BoutonRond
                libelle="Envoyer"
                type="submit"
                disabled={texte.trim() === '' || refus !== null}
              >
                <ArrowUp aria-hidden="true" className="size-4" strokeWidth={2} />
              </BoutonRond>
            </div>
          </div>
          {erreur ? (
            <MessageErreur className="mt-2 px-1">{erreur}</MessageErreur>
          ) : (
            <p
              className={cn(
                'mt-1 px-1 text-petite',
                refus ? 'text-danger-texte' : 'text-texte-pale'
              )}
            >
              {refus ?? `Deux lignes et ${TEXTE_MAX} caractères au plus.`}
            </p>
          )}
        </div>
      </form>
    </div>
  )
}

interface ProprietesLigneCanal {
  message: MessageCanal
  debutDeGroupe: boolean
  messages: MessageCanal[]
  equipe: Agent[]
  qui: (auteur: AuteurCanal) => Presentation
  onReagir: (emoji: string) => void
  onRepondre: () => void
  onAllerA: (messageId: string) => void
}

function LigneCanal({
  message,
  debutDeGroupe,
  messages,
  equipe,
  qui,
  onReagir,
  onRepondre,
  onAllerA
}: ProprietesLigneCanal): React.JSX.Element {
  const { nom, teinte } = qui(message.auteur)
  const couleurs = COULEURS_TEINTE[teinte]
  const moi: AuteurCanal = { type: 'utilisateur' }
  const estMoi = message.auteur.type === 'utilisateur'
  const cite = message.citeId ? messages.find((m) => m.id === message.citeId) : undefined
  const heure = formatHeure.format(Date.parse(message.date))

  const actions = (
    <div
      className={cn(
        'flex shrink-0 items-center self-center opacity-0 transition-opacity group-focus-within/canal:opacity-100 group-hover/canal:opacity-100',
        estMoi && 'flex-row-reverse'
      )}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-xs" aria-label="Répondre" onClick={onRepondre}>
            <Reply strokeWidth={1.75} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Répondre</TooltipContent>
      </Tooltip>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Ajouter une réaction"
            className="data-[state=open]:opacity-100"
          >
            <SmilePlus strokeWidth={1.75} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="flex min-w-0 gap-0.5 p-1">
          {EMOJIS_COURANTS.map((emoji) => (
            <DropdownMenuItem key={emoji} onSelect={() => onReagir(emoji)} aria-label={emoji}>
              {emoji}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )

  return (
    <li
      id={`canal-msg-${message.id}`}
      className={cn(
        'group/canal flex gap-2',
        debutDeGroupe ? 'mt-3 first:mt-0' : 'mt-0.5',
        estMoi && 'justify-end'
      )}
    >
      {!estMoi &&
        (debutDeGroupe ? (
          <AvatarAgent agent={{ nom, teinte }} taille={32} className="mt-0.5" />
        ) : (
          <span className="w-8 shrink-0" aria-hidden="true" />
        ))}
      <div
        className={cn('flex min-w-0 max-w-[85%] flex-col', estMoi ? 'items-end' : 'items-start')}
      >
        {!estMoi && debutDeGroupe && (
          <span className="mb-0.5 px-1 text-petite font-semibold" style={{ color: couleurs.texte }}>
            {nom}
          </span>
        )}
        <div className={cn('flex min-w-0 max-w-full gap-1', estMoi && 'flex-row-reverse')}>
          <div
            className={cn(
              'min-w-0 rounded-xl border px-3 py-1.5 text-texte transition-colors duration-(--duree-etat)',
              estMoi
                ? 'border-vert/30 bg-vert-voile hover:bg-[color-mix(in_srgb,var(--vert-voile),var(--texte)_8%)]'
                : cn(
                    'border-bordure bg-(--fond-bulle) hover:bg-[color-mix(in_srgb,var(--fond-bulle),var(--texte)_8%)]',
                    debutDeGroupe && 'rounded-tl-sm'
                  )
            )}
            style={
              estMoi
                ? undefined
                : {
                    ['--fond-bulle' as string]: couleurs.fond,
                    borderColor: `color-mix(in srgb, ${couleurs.texte} 22%, ${couleurs.fond})`
                  }
            }
          >
            {message.citeId && (
              <Citation cite={cite} qui={qui} onAller={() => cite && onAllerA(cite.id)} />
            )}
            <p className="break-words whitespace-pre-line">
              <TexteAvecMentions texte={message.texte} equipe={equipe} />
              <Tooltip>
                <TooltipTrigger asChild>
                  <time
                    dateTime={message.date}
                    className="relative top-[3px] float-right ml-3 text-[11.5px] leading-none text-texte-doux"
                  >
                    {heure}
                  </time>
                </TooltipTrigger>
                <TooltipContent>{dateComplete(message.date)}</TooltipContent>
              </Tooltip>
            </p>
          </div>
          {actions}
        </div>
        {message.reactions.length > 0 && (
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {message.reactions.map((reaction) => {
              const miennes = reaction.auteurs.some((auteur) => memeAuteur(auteur, moi))
              const noms = reaction.auteurs.map((auteur) => qui(auteur).nom).join(', ')
              return (
                <Tooltip key={reaction.emoji}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onReagir(reaction.emoji)}
                      aria-pressed={miennes}
                      aria-label={`${reaction.emoji} ${reaction.auteurs.length} : ${noms}`}
                      className={cn(
                        'inline-flex h-6 items-center gap-1 rounded-full border px-2 text-petite focus-visible:outline-2 focus-visible:outline-vert',
                        miennes
                          ? 'border-vert bg-vert-voile text-texte'
                          : 'border-bordure bg-surface text-texte-doux hover:bg-fond-survol'
                      )}
                    >
                      <span aria-hidden="true">{reaction.emoji}</span>
                      {reaction.auteurs.length}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{noms}</TooltipContent>
                </Tooltip>
              )
            })}
          </div>
        )}
      </div>
    </li>
  )
}

function Citation({
  cite,
  qui,
  onAller
}: {
  cite: MessageCanal | undefined
  qui: (auteur: AuteurCanal) => Presentation
  onAller: () => void
}): React.JSX.Element {
  if (!cite) {
    return (
      <p className="mb-1 rounded-md bg-surface/60 px-2 py-1 text-petite text-texte-doux italic">
        Message plus ancien
      </p>
    )
  }
  const { nom, teinte } = qui(cite.auteur)
  return (
    <button
      type="button"
      onClick={onAller}
      aria-label={`Aller au message de ${nom}`}
      className="mb-1 block w-full rounded-md border-l-[3px] bg-surface/60 px-2 py-1 text-left text-petite focus-visible:outline-2 focus-visible:outline-vert"
      style={{ borderLeftColor: COULEURS_TEINTE[teinte].point }}
    >
      <span className="block font-semibold" style={{ color: COULEURS_TEINTE[teinte].texte }}>
        {nom}
      </span>
      <span className="line-clamp-2 break-words text-texte-doux">{cite.texte}</span>
    </button>
  )
}

/** Le texte, avec les « @Prénom » de l'équipe mis en valeur dans la teinte du collègue. */
function TexteAvecMentions({
  texte,
  equipe
}: {
  texte: string
  equipe: Agent[]
}): React.JSX.Element {
  const parties = decouperMentions(
    texte,
    equipe.map((agent) => agent.nom)
  )
  return (
    <>
      {parties.map((partie, rang) => {
        if (partie.type === 'texte') return <span key={rang}>{partie.texte}</span>
        const agent = equipe.find(
          (a) => a.nom.toLocaleLowerCase('fr-FR') === partie.nom.toLocaleLowerCase('fr-FR')
        )
        return (
          <span
            key={rang}
            className="font-semibold"
            style={agent ? { color: COULEURS_TEINTE[agent.teinte].texte } : undefined}
          >
            @{partie.nom}
          </span>
        )
      })}
    </>
  )
}
