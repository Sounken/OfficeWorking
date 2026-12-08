import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowUp, FolderX, Hash, SmilePlus } from 'lucide-react'
import type { Agent, AuteurCanal, MessageCanal } from '@shared/contrat'
import { TEXTE_MAX, erreurTexte, memeAuteur } from '@shared/regles-canal'
import { AvatarAgent } from '@renderer/components/AvatarAgent'
import { EtatVide } from '@renderer/components/EtatVide'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { messageErreur } from '@renderer/lib/erreurs'
import { horodatage, useMaintenant } from '@renderer/lib/dates'
import { cn } from '@renderer/lib/utils'
import { useMoteur } from '@renderer/moteur/contexte'
import { agentParId } from '@renderer/moteur/selecteurs'

type Presentation = Pick<Agent, 'nom' | 'teinte'>

/** Les réactions proposées à l'utilisateur : peu, et courantes. */
const EMOJIS_COURANTS = ['👍', '👀', '🎉', '✅', '❓', '🙏']

/** Route `/canal/:projetId` : les messages très courts que l'équipe laisse sur un projet. */
export function PageCanal(): React.JSX.Element {
  const { projetId = '' } = useParams()
  const { projets, canaux, equipe, reglages, actions } = useMoteur()
  const maintenant = useMaintenant()
  const fin = useRef<HTMLDivElement>(null)
  const [texte, setTexte] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [projetEnEchec, setProjetEnEchec] = useState<string | null>(null)
  const projet = projets.find((candidat) => candidat.id === projetId)
  const messages = canaux[projetId]
  const lectureEnEchec = projetEnEchec === projetId

  useEffect(() => {
    actions.chargerCanal(projetId).catch(() => setProjetEnEchec(projetId))
  }, [projetId, actions])

  // Un nouveau message amène en bas : le canal se lit du plus ancien au plus récent.
  useEffect(() => {
    fin.current?.scrollIntoView({ block: 'end' })
  }, [messages?.length])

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
      await actions.posterDansLeCanal(projetId, texte)
      setTexte('')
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

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-bordure-ligne px-6">
        <Hash aria-hidden="true" className="size-5 text-texte-doux" strokeWidth={1.75} />
        <div className="min-w-0 leading-tight">
          <h1 className="text-[15px] font-semibold text-texte">Canal</h1>
          <p className="mt-0.5 truncate text-petite text-texte-doux">{projet.nom}</p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
        {lectureEnEchec && (
          <p role="alert" className="py-10 text-center text-danger-texte">
            Le canal de ce projet n&apos;a pas pu être lu.
          </p>
        )}
        {messages && messages.length === 0 && (
          <p className="py-10 text-center text-texte-doux">
            Rien pour l&apos;instant. Les agents y signalent le début et la fin de leurs tâches.
          </p>
        )}
        <ul className="mx-auto max-w-2xl space-y-1">
          {messages?.map((message) => (
            <LigneCanal
              key={message.id}
              message={message}
              maintenant={maintenant}
              qui={qui}
              onReagir={(emoji) => void reagir(message.id, emoji)}
            />
          ))}
        </ul>
        <div ref={fin} />
      </div>

      <form
        onSubmit={(e) => void envoyer(e)}
        className="shrink-0 border-t border-bordure-ligne px-6 py-3"
      >
        <div className="mx-auto max-w-2xl">
          <div className="flex items-end gap-2">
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
              className="min-h-9 flex-1 resize-none rounded-md border border-bordure bg-surface px-3 py-1.5 text-texte placeholder:text-texte-pale focus-visible:outline-2 focus-visible:outline-vert"
            />
            <Button
              type="submit"
              size="icon"
              aria-label="Envoyer"
              disabled={texte.trim() === '' || refus !== null}
            >
              <ArrowUp strokeWidth={2} />
            </Button>
          </div>
          <p
            className={cn(
              'mt-1 text-petite',
              refus || erreur ? 'text-danger-texte' : 'text-texte-pale'
            )}
          >
            {refus ?? erreur ?? `Deux lignes et ${TEXTE_MAX} caractères au plus.`}
          </p>
        </div>
      </form>
    </div>
  )
}

interface ProprietesLigneCanal {
  message: MessageCanal
  maintenant: number
  qui: (auteur: AuteurCanal) => Presentation
  onReagir: (emoji: string) => void
}

function LigneCanal({
  message,
  maintenant,
  qui,
  onReagir
}: ProprietesLigneCanal): React.JSX.Element {
  const { nom, teinte } = qui(message.auteur)
  const moi: AuteurCanal = { type: 'utilisateur' }

  return (
    <li className="group/canal flex gap-3 rounded-md px-2 py-1.5 hover:bg-fond-survol-page">
      <AvatarAgent agent={{ nom, teinte }} taille={30} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2">
          <span className="font-semibold text-texte">{nom}</span>
          <span className="text-petite text-texte-pale">
            {horodatage(message.date, maintenant)}
          </span>
        </p>
        <p className="break-words whitespace-pre-line text-texte">{message.texte}</p>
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
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Ajouter une réaction"
                className="opacity-0 group-focus-within/canal:opacity-100 group-hover/canal:opacity-100 data-[state=open]:opacity-100"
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
      </div>
    </li>
  )
}
